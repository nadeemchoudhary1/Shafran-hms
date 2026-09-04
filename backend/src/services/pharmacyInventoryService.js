import { Medicine } from '../models/Medicine.js';
import { PharmacyBatch } from '../models/PharmacyBatch.js';
import { PharmacyInventoryTransaction } from '../models/PharmacyInventoryTransaction.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';
import { env } from '../config/env.js';


// "Low Stock" is a medicine-wide signal (do we have enough of this
// medicine overall, across every batch) — it needs the parent medicine's
// aggregate totalQuantity/minStock, not one batch's own quantity, which
// is often small by design (a partial delivery) without being a shortage.
// Expiry, by contrast, is inherently per-batch.
export const computeBatchStockStatus = (batch, medicine, now = new Date()) => {
  if (batch.expiryDate <= now) return 'Expired';
  const nearExpiryThreshold = new Date(now.getTime() + env.pharmacy.nearExpiryDays * 86_400_000);
  if (batch.expiryDate <= nearExpiryThreshold) return 'Near Expiry';
  if (medicine && medicine.totalQuantity <= medicine.minStock) return 'Low Stock';
  return 'Normal';
};

const projectBatch = (batch, medicine) => ({
  ...batch.toJSON(),
  stockStatus: computeBatchStockStatus(batch, medicine),
});

// ---------------------------------------------------------------------------
// Batches / stock queries
// ---------------------------------------------------------------------------

export const listBatches = async ({ medicineId, batchNumber, supplier, status, page = 1, limit = 50 }) => {
  const filter = {};
  if (medicineId) filter.medicineId = medicineId;
  if (batchNumber) filter.batchNumber = batchNumber;
  if (supplier) filter.supplier = supplier;

  const batches = await PharmacyBatch.find(filter).sort({ expiryDate: 1 });
  const medicines = await Medicine.find({ _id: { $in: [...new Set(batches.map((b) => String(b.medicineId)))] } });
  const medicineById = new Map(medicines.map((m) => [String(m._id), m]));

  let projected = batches.map((b) => projectBatch(b, medicineById.get(String(b.medicineId))));

  if (status) {
    projected = projected.filter((b) => b.stockStatus === status);
  }

  const total = projected.length;
  const skip = (page - 1) * limit;
  const items = projected.slice(skip, skip + limit);

  return { items, page, limit, total };
};

export const getBatchById = async (id) => {
  const batch = await PharmacyBatch.findById(id);
  if (!batch) {
    throw new ApiError(404, 'Pharmacy batch not found');
  }
  const medicine = await Medicine.findById(batch.medicineId);
  return projectBatch(batch, medicine);
};

export const listTransactions = async ({ medicineId, batchId, transactionType, dateFrom, dateTo, page = 1, limit = 50 }) => {
  const filter = {};
  if (medicineId) filter.medicineId = medicineId;
  if (batchId) filter.batchId = batchId;
  if (transactionType) filter.transactionType = transactionType;
  if (dateFrom || dateTo) {
    filter.createdAt = {};
    if (dateFrom) filter.createdAt.$gte = new Date(`${dateFrom}T00:00:00.000`);
    if (dateTo) filter.createdAt.$lte = new Date(`${dateTo}T23:59:59.999`);
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    PharmacyInventoryTransaction.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    PharmacyInventoryTransaction.countDocuments(filter),
  ]);

  return { items, page, limit, total };
};

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export const addStock = async (payload, actor) => {
  const medicine = await Medicine.findById(payload.medicineId);
  if (!medicine || !medicine.isActive) {
    throw new ApiError(400, 'Referenced medicine does not exist or is inactive');
  }

  let batch = await PharmacyBatch.findOne({ medicineId: medicine._id, batchNumber: payload.batchNumber });
  const previousStock = batch ? batch.remainingQuantity : 0;

  if (batch) {
    // Top up an existing batch — never overwrite expiryDate on an
    // existing batch (would silently corrupt FEFO ordering for stock
    // already counted under the original expiry).
    batch.quantity += payload.quantity;
    batch.remainingQuantity += payload.quantity;
    if (payload.supplier !== undefined) batch.supplier = payload.supplier;
    batch.purchasePrice = payload.purchasePrice;
    batch.issuePrice = payload.issuePrice;
    if (payload.location !== undefined) batch.location = payload.location;
    if (payload.minStock !== undefined) batch.minStock = payload.minStock;
    batch.updatedBy = actor.id;
    await batch.save();
  } else {
    batch = await PharmacyBatch.create({
      medicineId: medicine._id,
      batchNumber: payload.batchNumber,
      expiryDate: payload.expiryDate,
      supplier: payload.supplier,
      purchasePrice: payload.purchasePrice,
      issuePrice: payload.issuePrice,
      quantity: payload.quantity,
      remainingQuantity: payload.quantity,
      minStock: payload.minStock || 0,
      receivedDate: new Date(),
      location: payload.location,
      status: 'Active',
      createdBy: actor.id,
    });
  }

  medicine.totalQuantity += payload.quantity;
  await medicine.save();

  const transaction = await PharmacyInventoryTransaction.create({
    medicineId: medicine._id,
    batchId: batch._id,
    transactionType: 'STOCK_IN',
    quantity: payload.quantity,
    previousStock,
    newStock: batch.remainingQuantity,
    performedBy: actor.id,
    reason: 'Stock received',
  });

  auditLog('ADD_PHARMACY_STOCK', {
    actorId: actor.id,
    medicineId: String(medicine._id),
    batchId: String(batch._id),
    quantity: payload.quantity,
  });

  return { batch: projectBatch(batch, medicine), transaction };
};

export const adjustStock = async (payload, actor) => {
  const batch = await PharmacyBatch.findById(payload.batchId);
  if (!batch) {
    throw new ApiError(404, 'Pharmacy batch not found');
  }

  const { quantity, reason } = payload;

  // Atomic, race-safe conditional update — never allows remainingQuantity
  // to go negative even under concurrent requests, the same
  // findOneAndUpdate-with-$gte-guard pattern used for dispensing below.
  const filter = { _id: batch._id };
  if (quantity < 0) {
    filter.remainingQuantity = { $gte: -quantity };
  }

  const updated = await PharmacyBatch.findOneAndUpdate(
    filter,
    { $inc: { remainingQuantity: quantity }, $set: { updatedBy: actor.id } },
    { new: true },
  );

  if (!updated) {
    throw new ApiError(409, 'Adjustment would result in negative stock');
  }

  const medicine = await Medicine.findByIdAndUpdate(
    batch.medicineId,
    { $inc: { totalQuantity: quantity } },
    { new: true },
  );

  const transaction = await PharmacyInventoryTransaction.create({
    medicineId: batch.medicineId,
    batchId: batch._id,
    transactionType: 'ADJUSTMENT',
    quantity,
    previousStock: batch.remainingQuantity,
    newStock: updated.remainingQuantity,
    performedBy: actor.id,
    reason,
  });

  auditLog('ADJUST_PHARMACY_STOCK', {
    actorId: actor.id,
    medicineId: String(batch.medicineId),
    batchId: String(batch._id),
    quantity,
  });

  return { batch: projectBatch(updated, medicine), transaction };
};

export const updateBatch = async (id, updates, actor) => {
  const batch = await PharmacyBatch.findById(id);
  if (!batch) {
    throw new ApiError(404, 'Pharmacy batch not found');
  }
  Object.assign(batch, updates);
  batch.updatedBy = actor.id;
  await batch.save();
  auditLog('UPDATE_PHARMACY_STOCK', { actorId: actor.id, batchId: id, fields: Object.keys(updates) });
  const medicine = await Medicine.findById(batch.medicineId);
  return projectBatch(batch, medicine);
};
