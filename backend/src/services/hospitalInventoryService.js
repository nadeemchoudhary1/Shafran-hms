import { HospitalInventoryItem } from '../models/HospitalInventoryItem.js';
import { HospitalInventoryTransaction } from '../models/HospitalInventoryTransaction.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';
import { nextSequence, formatSequence } from '../utils/nextSequence.js';
import { deriveStatus } from '../config/hospitalInventoryStatus.js';

// Never log item notes/pricing/supplier detail — only ids and action
// metadata, matching every other module's audit convention.

const RETIRED_LOCKED_ACTIONS = new Set(['ASSIGN', 'STOCK_OUT', 'TRANSFER', 'MAINTENANCE', 'DAMAGE']);

const assertMutable = (item, transactionType) => {
  if (!item.isActive) {
    throw new ApiError(409, 'Item has been removed');
  }
  if (item.status === 'Retired' && RETIRED_LOCKED_ACTIONS.has(transactionType)) {
    throw new ApiError(409, 'A retired item cannot be assigned, stocked out, transferred, damaged, or sent for maintenance');
  }
};

const recordTransaction = async (payload) => HospitalInventoryTransaction.create(payload);

/**
 * Applies a signed delta to `field`, guarded atomically so it can never
 * go negative under concurrent requests — the same
 * findOneAndUpdate-with-$gte-guard strategy used by Pharmacy (Step 8) and
 * Billing (Step 10). Returns the updated document, or null if the guard
 * failed (insufficient quantity / item changed concurrently).
 */
const applyDelta = async (itemId, updates, guardField, guardMin) => {
  const filter = { _id: itemId, isActive: true };
  if (guardField) filter[guardField] = { $gte: guardMin };
  return HospitalInventoryItem.findOneAndUpdate(filter, { $inc: updates }, { new: true });
};

const syncStatus = async (item, actor, extraSet = {}) => {
  const newStatus = deriveStatus(item);
  const updated = await HospitalInventoryItem.findByIdAndUpdate(
    item._id,
    { $set: { status: newStatus, updatedBy: actor.id, ...extraSet } },
    { new: true },
  );
  return updated;
};

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export const listItems = async (
  actor,
  {
    q,
    itemCode,
    serialNumber,
    category,
    itemType,
    department,
    location,
    status,
    condition,
    lowStock,
    page = 1,
    limit = 50,
  },
) => {
  const filter = { isActive: true };
  if (itemCode) filter.itemCode = itemCode;
  if (serialNumber) filter.serialNumber = serialNumber;
  if (category) filter.category = category;
  if (itemType) filter.itemType = itemType;
  if (department) filter.department = department;
  if (location) filter.location = location;
  if (status) filter.status = status;
  if (condition) filter.condition = condition;
  if (q) {
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { itemName: { $regex: escaped, $options: 'i' } },
      { itemCode: { $regex: escaped, $options: 'i' } },
      { serialNumber: { $regex: escaped, $options: 'i' } },
    ];
  }
  if (lowStock) {
    filter.$expr = { $lte: ['$availableQuantity', '$minimumStock'] };
    filter.minimumStock = { $gt: 0 };
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    HospitalInventoryItem.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    HospitalInventoryItem.countDocuments(filter),
  ]);
  return { items, page, limit, total };
};

export const getItemById = async (id) => {
  const item = await HospitalInventoryItem.findOne({ _id: id, isActive: true });
  if (!item) throw new ApiError(404, 'Hospital inventory item not found');
  return item;
};

export const listTransactions = async ({ itemId, transactionType, dateFrom, dateTo, page = 1, limit = 50 }) => {
  const filter = {};
  if (itemId) filter.itemId = itemId;
  if (transactionType) filter.transactionType = transactionType;
  if (dateFrom || dateTo) {
    filter.timestamp = {};
    if (dateFrom) filter.timestamp.$gte = new Date(`${dateFrom}T00:00:00.000Z`);
    if (dateTo) filter.timestamp.$lte = new Date(`${dateTo}T23:59:59.999Z`);
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    HospitalInventoryTransaction.find(filter).sort({ timestamp: -1 }).skip(skip).limit(limit),
    HospitalInventoryTransaction.countDocuments(filter),
  ]);
  return { items, page, limit, total };
};

export const getSummary = async () => {
  const [byStatus, byType, lowStockCount] = await Promise.all([
    HospitalInventoryItem.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    HospitalInventoryItem.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$itemType', count: { $sum: 1 }, totalQuantity: { $sum: '$quantity' } } },
    ]),
    HospitalInventoryItem.countDocuments({
      isActive: true,
      minimumStock: { $gt: 0 },
      $expr: { $lte: ['$availableQuantity', '$minimumStock'] },
    }),
  ]);

  const statusCounts = Object.fromEntries(byStatus.map((s) => [s._id, s.count]));
  const totalItems = await HospitalInventoryItem.countDocuments({ isActive: true });

  return {
    totalItems,
    byStatus: statusCounts,
    byType,
    lowStockItems: lowStockCount,
  };
};

// ---------------------------------------------------------------------------
// Item CRUD
// ---------------------------------------------------------------------------

export const createItem = async (payload, actor) => {
  const seq = await nextSequence('hospital-inventory-code');
  const itemCode = formatSequence('SH-INV', seq);

  const availableQuantity = payload.quantity ?? 0;
  const item = await HospitalInventoryItem.create({
    ...payload,
    itemCode,
    quantity: availableQuantity,
    availableQuantity,
    assignedQuantity: 0,
    damagedQuantity: 0,
    maintenanceQuantity: 0,
    retiredQuantity: 0,
    status: availableQuantity > 0 ? 'Available' : 'Out of Stock',
    createdBy: actor.id,
  });

  await recordTransaction({
    itemId: item._id,
    transactionType: 'STOCK_IN',
    quantity: availableQuantity,
    previousQuantity: 0,
    newQuantity: availableQuantity,
    previousStatus: null,
    newStatus: item.status,
    reason: 'Initial stock',
    performedBy: actor.id,
    timestamp: new Date(),
  });

  auditLog('CREATE_HOSPITAL_INVENTORY', { actorId: actor.id, itemId: String(item._id) });
  return item;
};

export const updateItem = async (id, updates, actor) => {
  const item = await getItemById(id);
  // Quantity buckets and status are never edited via this generic
  // endpoint — they only ever change through the dedicated
  // stock-in/out/assign/transfer/... operations below, each of which
  // creates its own transaction record.
  Object.assign(item, updates, { updatedBy: actor.id });
  await item.save();
  auditLog('UPDATE_HOSPITAL_INVENTORY', { actorId: actor.id, itemId: id, fields: Object.keys(updates) });
  return item;
};

// ---------------------------------------------------------------------------
// Stock operations
// ---------------------------------------------------------------------------

export const stockIn = async (id, { quantity, reason, reference, notes }, actor) => {
  const item = await getItemById(id);
  assertMutable(item, 'STOCK_IN');
  const previousQuantity = item.quantity;

  const updated = await applyDelta(id, { quantity, availableQuantity: quantity });
  if (!updated) throw new ApiError(409, 'Item changed concurrently — reload and retry');
  const final = await syncStatus(updated, actor);

  await recordTransaction({
    itemId: id,
    transactionType: 'STOCK_IN',
    quantity,
    previousQuantity,
    newQuantity: final.quantity,
    previousStatus: item.status,
    newStatus: final.status,
    reason,
    reference,
    notes,
    performedBy: actor.id,
    timestamp: new Date(),
  });

  auditLog('STOCK_IN_HOSPITAL_INVENTORY', { actorId: actor.id, itemId: id, quantity });
  return final;
};

export const stockOut = async (id, { quantity, reason, reference, notes }, actor) => {
  const item = await getItemById(id);
  assertMutable(item, 'STOCK_OUT');
  const previousQuantity = item.quantity;

  const updated = await applyDelta(id, { quantity: -quantity, availableQuantity: -quantity }, 'availableQuantity', quantity);
  if (!updated) throw new ApiError(400, 'Insufficient available quantity for this stock-out');
  const final = await syncStatus(updated, actor);

  await recordTransaction({
    itemId: id,
    transactionType: 'STOCK_OUT',
    quantity,
    previousQuantity,
    newQuantity: final.quantity,
    previousStatus: item.status,
    newStatus: final.status,
    reason,
    reference,
    notes,
    performedBy: actor.id,
    timestamp: new Date(),
  });

  auditLog('STOCK_OUT_HOSPITAL_INVENTORY', { actorId: actor.id, itemId: id, quantity });
  return final;
};

export const adjustQuantity = async (id, { delta, reason }, actor) => {
  const item = await getItemById(id);
  const previousQuantity = item.availableQuantity;

  const updates = { quantity: delta, availableQuantity: delta };
  const guardField = delta < 0 ? 'availableQuantity' : undefined;
  const guardMin = delta < 0 ? -delta : undefined;

  const updated = await applyDelta(id, updates, guardField, guardMin);
  if (!updated) throw new ApiError(409, 'Adjustment would result in negative available quantity');
  const final = await syncStatus(updated, actor);

  await recordTransaction({
    itemId: id,
    transactionType: 'ADJUSTMENT',
    quantity: Math.abs(delta),
    previousQuantity,
    newQuantity: final.availableQuantity,
    previousStatus: item.status,
    newStatus: final.status,
    reason,
    performedBy: actor.id,
    timestamp: new Date(),
  });

  auditLog('ADJUST_HOSPITAL_INVENTORY', { actorId: actor.id, itemId: id, delta });
  return final;
};

// ---------------------------------------------------------------------------
// Bucket-move operations (assign / transfer / return / damage /
// maintenance / maintenance-return / retire)
// ---------------------------------------------------------------------------

const moveBucket = async (id, { fromField, toField, quantity, transactionType, actor, itemUpdates = {} }) => {
  const item = await getItemById(id);
  assertMutable(item, transactionType);

  const updated = await applyDelta(id, { [fromField]: -quantity, [toField]: quantity }, fromField, quantity);
  if (!updated) throw new ApiError(400, `Insufficient ${fromField} for this operation`);
  const final = await syncStatus(updated, actor, itemUpdates);

  return { item, updated: final, previousQuantity: item[fromField], newQuantity: updated[fromField] };
};

export const assignItem = async (id, { quantity, assignedTo, toLocation, toDepartment, reason, reference, notes }, actor) => {
  const { item, updated: final, previousQuantity, newQuantity } = await moveBucket(id, {
    fromField: 'availableQuantity',
    toField: 'assignedQuantity',
    quantity,
    transactionType: 'ASSIGN',
    actor,
    itemUpdates: {
      ...(assignedTo !== undefined ? { assignedTo } : {}),
      ...(toLocation !== undefined ? { location: toLocation } : {}),
      ...(toDepartment !== undefined ? { department: toDepartment } : {}),
    },
  });

  await recordTransaction({
    itemId: id,
    transactionType: 'ASSIGN',
    quantity,
    previousQuantity,
    newQuantity,
    previousStatus: item.status,
    newStatus: final.status,
    fromLocation: item.location,
    toLocation: toLocation ?? item.location,
    fromDepartment: item.department,
    toDepartment: toDepartment ?? item.department,
    assignedTo,
    reason,
    reference,
    notes,
    performedBy: actor.id,
    timestamp: new Date(),
  });

  auditLog('ASSIGN_HOSPITAL_INVENTORY', { actorId: actor.id, itemId: id, quantity });
  return final;
};

export const transferItem = async (id, { toLocation, toDepartment, wardId, roomId, reason, reference, notes }, actor) => {
  const item = await getItemById(id);
  assertMutable(item, 'TRANSFER');

  const final = await HospitalInventoryItem.findByIdAndUpdate(
    id,
    {
      $set: {
        ...(toLocation !== undefined ? { location: toLocation } : {}),
        ...(toDepartment !== undefined ? { department: toDepartment } : {}),
        ...(wardId !== undefined ? { wardId } : {}),
        ...(roomId !== undefined ? { roomId } : {}),
        updatedBy: actor.id,
      },
    },
    { new: true },
  );

  await recordTransaction({
    itemId: id,
    transactionType: 'TRANSFER',
    previousQuantity: item.quantity,
    newQuantity: final.quantity,
    previousStatus: item.status,
    newStatus: final.status,
    fromLocation: item.location,
    toLocation: toLocation ?? item.location,
    fromDepartment: item.department,
    toDepartment: toDepartment ?? item.department,
    reason,
    reference,
    notes,
    performedBy: actor.id,
    timestamp: new Date(),
  });

  auditLog('TRANSFER_HOSPITAL_INVENTORY', { actorId: actor.id, itemId: id });
  return final;
};

export const returnItem = async (id, { quantity, reason, reference, notes }, actor) => {
  const { item, updated: final, previousQuantity, newQuantity } = await moveBucket(id, {
    fromField: 'assignedQuantity',
    toField: 'availableQuantity',
    quantity,
    transactionType: 'RETURN',
    actor,
    itemUpdates: { assignedTo: null },
  });

  await recordTransaction({
    itemId: id,
    transactionType: 'RETURN',
    quantity,
    previousQuantity,
    newQuantity,
    previousStatus: item.status,
    newStatus: final.status,
    reason,
    reference,
    notes,
    performedBy: actor.id,
    timestamp: new Date(),
  });

  auditLog('RETURN_HOSPITAL_INVENTORY', { actorId: actor.id, itemId: id, quantity });
  return final;
};

export const markDamaged = async (id, { quantity, fromBucket = 'availableQuantity', reason, notes }, actor) => {
  if (!['availableQuantity', 'assignedQuantity'].includes(fromBucket)) {
    throw new ApiError(400, 'fromBucket must be availableQuantity or assignedQuantity');
  }
  const { item, updated: final, previousQuantity, newQuantity } = await moveBucket(id, {
    fromField: fromBucket,
    toField: 'damagedQuantity',
    quantity,
    transactionType: 'DAMAGE',
    actor,
    itemUpdates: { condition: 'Damaged' },
  });

  await recordTransaction({
    itemId: id,
    transactionType: 'DAMAGE',
    quantity,
    previousQuantity,
    newQuantity,
    previousStatus: item.status,
    newStatus: final.status,
    reason,
    notes,
    performedBy: actor.id,
    timestamp: new Date(),
  });

  auditLog('DAMAGE_HOSPITAL_INVENTORY', { actorId: actor.id, itemId: id, quantity });
  return final;
};

export const sendForMaintenance = async (id, { quantity, fromBucket = 'availableQuantity', reason, notes }, actor) => {
  if (!['availableQuantity', 'assignedQuantity', 'damagedQuantity'].includes(fromBucket)) {
    throw new ApiError(400, 'fromBucket must be availableQuantity, assignedQuantity, or damagedQuantity');
  }
  const { item, updated: final, previousQuantity, newQuantity } = await moveBucket(id, {
    fromField: fromBucket,
    toField: 'maintenanceQuantity',
    quantity,
    transactionType: 'MAINTENANCE',
    actor,
    itemUpdates: { condition: 'Under Maintenance' },
  });

  await recordTransaction({
    itemId: id,
    transactionType: 'MAINTENANCE',
    quantity,
    previousQuantity,
    newQuantity,
    previousStatus: item.status,
    newStatus: final.status,
    reason,
    notes,
    performedBy: actor.id,
    timestamp: new Date(),
  });

  auditLog('MAINTENANCE_HOSPITAL_INVENTORY', { actorId: actor.id, itemId: id, quantity });
  return final;
};

export const returnFromMaintenance = async (id, { quantity, outcome = 'Repaired', reason, notes }, actor) => {
  if (!['Repaired', 'Damaged'].includes(outcome)) {
    throw new ApiError(400, 'outcome must be Repaired or Damaged');
  }
  const toField = outcome === 'Repaired' ? 'availableQuantity' : 'damagedQuantity';
  const { item, updated: final, previousQuantity, newQuantity } = await moveBucket(id, {
    fromField: 'maintenanceQuantity',
    toField,
    quantity,
    transactionType: 'MAINTENANCE_RETURN',
    actor,
    itemUpdates: { condition: outcome === 'Repaired' ? 'Good' : 'Damaged' },
  });

  await recordTransaction({
    itemId: id,
    transactionType: 'MAINTENANCE_RETURN',
    quantity,
    previousQuantity,
    newQuantity,
    previousStatus: item.status,
    newStatus: final.status,
    reason,
    notes,
    performedBy: actor.id,
    timestamp: new Date(),
  });

  auditLog('MAINTENANCE_HOSPITAL_INVENTORY', { actorId: actor.id, itemId: id, quantity, outcome });
  return final;
};

export const retireItem = async (id, { quantity, fromBucket = 'availableQuantity', reason, notes }, actor) => {
  if (!['availableQuantity', 'assignedQuantity', 'damagedQuantity', 'maintenanceQuantity'].includes(fromBucket)) {
    throw new ApiError(400, 'Invalid fromBucket for retirement');
  }
  const { item, updated: final, previousQuantity, newQuantity } = await moveBucket(id, {
    fromField: fromBucket,
    toField: 'retiredQuantity',
    quantity,
    transactionType: 'RETIRE',
    actor,
    itemUpdates: { condition: 'Retired' },
  });

  await recordTransaction({
    itemId: id,
    transactionType: 'RETIRE',
    quantity,
    previousQuantity,
    newQuantity,
    previousStatus: item.status,
    newStatus: final.status,
    reason,
    notes,
    performedBy: actor.id,
    timestamp: new Date(),
  });

  auditLog('RETIRE_HOSPITAL_INVENTORY', { actorId: actor.id, itemId: id, quantity });
  return final;
};
