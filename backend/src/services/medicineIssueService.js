import { MedicineIssue } from '../models/MedicineIssue.js';
import { Prescription } from '../models/Prescription.js';
import { PharmacyBatch } from '../models/PharmacyBatch.js';
import { Medicine } from '../models/Medicine.js';
import { PharmacyInventoryTransaction } from '../models/PharmacyInventoryTransaction.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { auditLog } from '../utils/auditLog.js';
import { DISPENSABLE_PRESCRIPTION_STATUSES } from '../config/pharmacyStatus.js';

/**
 * Atomically takes up to `desiredQty` units from one batch, never going
 * negative even under concurrent requests — the `remainingQuantity: {
 * $gte: takeQty }` filter is evaluated by MongoDB on a single document,
 * which is race-free without needing a multi-document transaction.
 * Returns the quantity actually taken (may be less than desired if a
 * concurrent request won the race in between the read and this call —
 * the caller re-reads and retries against the same or next batch).
 */
const takeFromBatch = async (batchId, takeQty) => {
  const updated = await PharmacyBatch.findOneAndUpdate(
    { _id: batchId, remainingQuantity: { $gte: takeQty } },
    { $inc: { remainingQuantity: -takeQty } },
    { new: true },
  );
  return updated;
};

/**
 * FEFO (First-Expiry-First-Out) allocation across a medicine's active,
 * unexpired, in-stock batches. Greedily consumes from the earliest-
 * expiring batch first, retrying with a smaller amount if a concurrent
 * request wins a race on a given batch, until `desiredQty` is satisfied
 * or stock runs out. Returns { allocations, issuedQty } — issuedQty may
 * be less than desiredQty (partial dispensing), never more.
 */
const allocateFefo = async (medicineId, desiredQty) => {
  const allocations = [];
  let remaining = desiredQty;

  const now = new Date();
  const candidates = await PharmacyBatch.find({
    medicineId,
    status: 'Active',
    expiryDate: { $gt: now },
    remainingQuantity: { $gt: 0 },
  }).sort({ expiryDate: 1 });

  for (const candidate of candidates) {
    if (remaining <= 0) break;

    let wantFromThisBatch = Math.min(remaining, candidate.remainingQuantity);
    // Retry a few times against this same batch in case of a concurrent
    // decrement between the query above and the atomic take below.
    for (let attempt = 0; attempt < 3 && wantFromThisBatch > 0; attempt += 1) {
      const updated = await takeFromBatch(candidate._id, wantFromThisBatch);
      if (updated) {
        allocations.push({ batch: updated, quantity: wantFromThisBatch, previousStock: updated.remainingQuantity + wantFromThisBatch });
        remaining -= wantFromThisBatch;
        wantFromThisBatch = 0;
      } else {
        const fresh = await PharmacyBatch.findById(candidate._id);
        wantFromThisBatch = Math.min(wantFromThisBatch, fresh?.remainingQuantity || 0);
      }
    }
  }

  return { allocations, issuedQty: desiredQty - remaining };
};

/** Best-effort compensation if something fails after stock was already
 * decremented — puts every consumed unit back. Not a true rollback (no
 * multi-document transaction in this environment — see
 * backend/README.md "Deviations"), but keeps stock consistent in the
 * common case of a later validation/save failure. */
const compensate = async (allocations) => {
  for (const alloc of allocations) {
    try {
      await PharmacyBatch.findByIdAndUpdate(alloc.batch._id, { $inc: { remainingQuantity: alloc.quantity } });
    } catch (err) {
      logger.error({ err: err.message, batchId: String(alloc.batch._id) }, 'Failed to compensate stock after error');
    }
  }
};

export const listMedicineIssues = async (actor, { patientId, prescriptionId, page = 1, limit = 20 }) => {
  const filter = {};
  if (actor.role === 'patient') {
    filter.patientId = actor.patientId;
  } else if (patientId) {
    filter.patientId = patientId;
  }
  if (prescriptionId) filter.prescriptionId = prescriptionId;

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    MedicineIssue.find(filter).sort({ issuedAt: -1 }).skip(skip).limit(limit),
    MedicineIssue.countDocuments(filter),
  ]);
  return { items, page, limit, total };
};

export const getMedicineIssueById = async (actor, id) => {
  const issue = await MedicineIssue.findById(id);
  if (!issue) {
    throw new ApiError(404, 'Medicine issue not found');
  }
  if (actor.role === 'patient' && String(issue.patientId) !== actor.patientId) {
    throw new ApiError(404, 'Medicine issue not found');
  }
  auditLog('VIEW_MEDICINE_ISSUE', { actorId: actor.id, issueId: id, patientId: String(issue.patientId) });
  return issue;
};

export const createMedicineIssue = async (payload, actor) => {
  const prescription = await Prescription.findById(payload.prescriptionId);
  if (!prescription) {
    throw new ApiError(404, 'Prescription not found');
  }

  if (!DISPENSABLE_PRESCRIPTION_STATUSES.includes(prescription.status)) {
    throw new ApiError(409, `Cannot dispense a prescription with status "${prescription.status}"`);
  }

  // Validate every requested line against the prescription BEFORE taking
  // any stock, so an invalid request never partially consumes inventory.
  const lines = payload.items.map((req) => {
    const item = prescription.items.find((i) => String(i.medicineId) === req.medicineId);
    if (!item) {
      throw new ApiError(400, `Medicine ${req.medicineId} is not part of this prescription`);
    }
    const remaining = item.quantity - item.dispensedQuantity;
    if (req.quantity > remaining) {
      throw new ApiError(
        400,
        `Requested quantity for "${item.name}" (${req.quantity}) exceeds the remaining prescribed quantity (${remaining})`,
      );
    }
    return { req, item };
  });

  const allAllocations = [];
  const issueItems = [];
  const medicineQuantityDelta = new Map(); // medicineId -> total consumed

  try {
    for (const { req, item } of lines) {
      const { allocations, issuedQty } = await allocateFefo(req.medicineId, req.quantity);
      if (issuedQty === 0) continue; // nothing available for this line — skip, don't fail the whole request

      allAllocations.push(...allocations);

      for (const alloc of allocations) {
        issueItems.push({
          medicineId: item.medicineId,
          name: item.name,
          batchId: alloc.batch._id,
          batchNumber: alloc.batch.batchNumber,
          prescribedQuantity: item.quantity,
          issuedQuantity: alloc.quantity,
          unit: item.unit,
          issuePrice: alloc.batch.issuePrice,
          lineTotal: Number((alloc.batch.issuePrice * alloc.quantity).toFixed(2)),
        });
      }

      item.dispensedQuantity += issuedQty;
      medicineQuantityDelta.set(req.medicineId, (medicineQuantityDelta.get(req.medicineId) || 0) + issuedQty);
    }

    if (issueItems.length === 0) {
      throw new ApiError(409, 'No stock is currently available for any requested item');
    }

    const totalQuantity = issueItems.reduce((sum, i) => sum + i.issuedQuantity, 0);

    const issue = await MedicineIssue.create({
      patientId: prescription.patientId,
      visitId: prescription.visitId,
      prescriptionId: prescription._id,
      pharmacistId: actor.id,
      issuedAt: new Date(),
      items: issueItems,
      totalQuantity,
      notes: payload.notes,
      createdBy: actor.id,
    });

    const allDispensed = prescription.items.every((i) => i.dispensedQuantity >= i.quantity);
    const anyDispensed = prescription.items.some((i) => i.dispensedQuantity > 0);
    prescription.status = allDispensed ? 'Dispensed' : anyDispensed ? 'Partially Dispensed' : prescription.status;
    prescription.updatedBy = actor.id;
    await prescription.save();

    for (const [medicineId, delta] of medicineQuantityDelta) {
      await Medicine.findByIdAndUpdate(medicineId, { $inc: { totalQuantity: -delta } });
    }

    await PharmacyInventoryTransaction.insertMany(
      allAllocations.map((alloc) => ({
        medicineId: issueItems.find((i) => String(i.batchId) === String(alloc.batch._id)).medicineId,
        batchId: alloc.batch._id,
        transactionType: 'MEDICINE_ISSUE',
        quantity: -alloc.quantity,
        previousStock: alloc.previousStock,
        newStock: alloc.batch.remainingQuantity,
        performedBy: actor.id,
        patientId: prescription.patientId,
        prescriptionId: prescription._id,
        issueId: issue._id,
        reason: 'Medicine dispensed against prescription',
      })),
    );

    const actionName =
      prescription.status === 'Dispensed' ? 'COMPLETE_MEDICINE_ISSUE' : 'PARTIAL_MEDICINE_ISSUE';
    auditLog(actionName, {
      actorId: actor.id,
      issueId: String(issue._id),
      prescriptionId: String(prescription._id),
      patientId: String(prescription.patientId),
      totalQuantity,
    });
    auditLog('CREATE_MEDICINE_ISSUE', { actorId: actor.id, issueId: String(issue._id) });

    return issue;
  } catch (err) {
    await compensate(allAllocations);
    throw err;
  }
};

// Minimal, explicitly-scoped foundation (§30): records an auditable return
// transaction; deliberately does NOT automatically restock the batch —
// restocking after a real-world inspection is a separate, explicit
// pharmacy.inventory.adjust action.
export const returnMedicine = async (payload, actor) => {
  const issue = await MedicineIssue.findById(payload.issueId);
  if (!issue) {
    throw new ApiError(404, 'Medicine issue not found');
  }

  const issuedLines = issue.items.filter((i) => String(i.medicineId) === payload.medicineId);
  if (issuedLines.length === 0) {
    throw new ApiError(400, 'This medicine was not part of the referenced issue');
  }
  const totalIssued = issuedLines.reduce((sum, l) => sum + l.issuedQuantity, 0);

  const priorReturns = await PharmacyInventoryTransaction.find({
    issueId: issue._id,
    medicineId: payload.medicineId,
    transactionType: 'RETURN',
  });
  const alreadyReturned = priorReturns.reduce((sum, t) => sum + Math.abs(t.quantity), 0);

  if (payload.quantity > totalIssued - alreadyReturned) {
    throw new ApiError(400, 'Return quantity exceeds the quantity issued (net of prior returns)');
  }

  const batchId = issuedLines[0].batchId;
  const batch = await PharmacyBatch.findById(batchId);
  // Stock is deliberately left untouched — previousStock/newStock are
  // recorded identically to reflect that truthfully, not as a placeholder.
  const currentStock = batch ? batch.remainingQuantity : 0;

  const transaction = await PharmacyInventoryTransaction.create({
    medicineId: payload.medicineId,
    batchId,
    transactionType: 'RETURN',
    quantity: -payload.quantity, // recorded for audit/reporting only — does not move stock
    previousStock: currentStock,
    newStock: currentStock,
    performedBy: actor.id,
    patientId: issue.patientId,
    prescriptionId: issue.prescriptionId,
    issueId: issue._id,
    reason: payload.reason,
  });

  auditLog('RETURN_MEDICINE', {
    actorId: actor.id,
    issueId: String(issue._id),
    medicineId: payload.medicineId,
    quantity: payload.quantity,
  });

  return transaction;
};
