import mongoose from 'mongoose';
import { Bill } from '../models/Bill.js';
import { BilledCharge } from '../models/BilledCharge.js';
import { LabOrder } from '../models/LabOrder.js';
import { RadiologyRequest } from '../models/RadiologyRequest.js';
import { MedicineIssue } from '../models/MedicineIssue.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';
import { computeLineItem, computeBillTotals } from '../utils/money.js';


// Statuses a source record must be in to be chargeable at all — matches
// each module's own "locked/finalized" status set (§19/§20: "do not
// charge based on uncompleted/cancelled tests unless business rules
// explicitly allow it"). Pharmacy has no such gate: a MedicineIssue
// document only ever exists for medicine that has actually been
// dispensed, so its mere existence already means "chargeable".
const CHARGEABLE_LAB_STATUSES = ['Verified', 'Report Ready'];
const CHARGEABLE_RADIOLOGY_STATUSES = ['Verified', 'Completed'];

const loadSource = async (sourceType, sourceId) => {
  if (sourceType === 'Lab') {
    const order = await LabOrder.findById(sourceId);
    if (!order) throw new ApiError(400, 'Referenced lab order does not exist');
    if (!CHARGEABLE_LAB_STATUSES.includes(order.status)) {
      throw new ApiError(409, `Lab order status ${order.status} is not chargeable`);
    }
    return { patientId: order.patientId, visitId: order.visitId };
  }
  if (sourceType === 'Radiology') {
    const request = await RadiologyRequest.findById(sourceId);
    if (!request) throw new ApiError(400, 'Referenced radiology request does not exist');
    if (!CHARGEABLE_RADIOLOGY_STATUSES.includes(request.status)) {
      throw new ApiError(409, `Radiology request status ${request.status} is not chargeable`);
    }
    return { patientId: request.patientId, visitId: request.visitId };
  }
  if (sourceType === 'Medicine') {
    const issue = await MedicineIssue.findById(sourceId);
    if (!issue) throw new ApiError(400, 'Referenced medicine issue does not exist');
    return { patientId: issue.patientId, visitId: issue.visitId };
  }
  throw new ApiError(400, `Unsupported source type: ${sourceType}`);
};

/**
 * Adds one billing line item to a Draft bill from a completed
 * clinical/pharmacy record — verifying the source record, confirming it
 * belongs to the same patient/visit as the target bill, confirming it's
 * chargeable, and atomically claiming duplicate-charge protection via
 * `BilledCharge`'s unique (sourceType, sourceId) index before ever
 * mutating the bill. Never touches the source module's own records
 * (§17/§18/§19/§20) — Billing only ever reads them.
 */
export const chargeFromSource = async (
  actor,
  billId,
  { sourceType, sourceId, description, quantity = 1, unitPriceMinor, taxRatePercent = 0, serviceCode },
) => {
  const bill = await Bill.findById(billId);
  if (!bill) throw new ApiError(404, 'Bill not found');
  if (bill.billStatus !== 'Draft') {
    throw new ApiError(409, 'Source charges can only be added to a Draft bill');
  }

  const source = await loadSource(sourceType, sourceId);
  if (String(source.patientId) !== String(bill.patientId)) {
    throw new ApiError(400, 'Source record does not belong to this bill\'s patient');
  }
  if (String(source.visitId) !== String(bill.visitId)) {
    throw new ApiError(400, 'Source record does not belong to this bill\'s visit');
  }

  const billItemId = new mongoose.Types.ObjectId();

  // Atomically claim the (sourceType, sourceId) pair — a duplicate
  // attempt (double-submit, retried request, a second operator) hits the
  // unique index and fails here, before the bill is touched at all.
  try {
    await BilledCharge.create({ sourceType, sourceId, billId, billItemId, createdBy: actor.id });
  } catch (err) {
    if (err.code === 11000) {
      throw new ApiError(409, 'This record has already been billed');
    }
    throw err;
  }

  try {
    const computed = computeLineItem({ quantity, unitPriceMinor, taxRatePercent });
    const item = {
      _id: billItemId,
      sourceType,
      sourceRefId: sourceId,
      serviceCode,
      description,
      quantity,
      unitPriceMinor,
      taxRatePercent,
      ...computed,
    };

    const items = [...bill.items, item];
    const totals = computeBillTotals(items, { discountType: bill.discountType, discountValue: bill.discountValue });

    bill.items = items;
    bill.subtotalMinor = totals.subtotalMinor;
    bill.discountAmountMinor = totals.discountAmountMinor;
    bill.taxAmountMinor = totals.taxAmountMinor;
    bill.totalMinor = totals.totalMinor;
    bill.balanceMinor = totals.totalMinor - bill.paidAmountMinor;
    bill.updatedBy = actor.id;
    await bill.save();

    auditLog('CHARGE_FROM_SOURCE', { actorId: actor.id, billId, sourceType, sourceId: String(sourceId) });
    return bill;
  } catch (err) {
    // Compensate: release the duplicate-charge claim if the bill
    // mutation itself failed, so the source record isn't left
    // permanently un-billable due to an unrelated failure.
    await BilledCharge.deleteOne({ sourceType, sourceId });
    throw err;
  }
};
