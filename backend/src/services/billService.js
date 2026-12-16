import { Bill } from '../models/Bill.js';
import { Patient } from '../models/Patient.js';
import { Visit } from '../models/Visit.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';
import { nextSequence, formatSequence } from '../utils/nextSequence.js';
import { computeLineItem, computeBillTotals } from '../utils/money.js';
import { DISCOUNT_AUTO_APPROVE_MAX_PERCENT } from '../config/billingStatus.js';

// Never log monetary line-item detail or patient-identifying context
// beyond ids — matches every other clinical module's audit convention,
// extended to "no payment/financial detail in normal logs" (§25).

const assertCanAccessBill = (actor, bill) => {
  if (actor.role === 'patient' && String(bill.patientId) !== actor.patientId) {
    throw new ApiError(404, 'Bill not found');
  }
};

const assertPatientExists = async (patientId) => {
  const patient = await Patient.findById(patientId);
  if (!patient) throw new ApiError(400, 'Referenced patient does not exist');
  return patient;
};

const assertVisitExists = async (visitId, patientId) => {
  const visit = await Visit.findById(visitId);
  if (!visit) throw new ApiError(400, 'Referenced visit does not exist');
  if (String(visit.patientId) !== String(patientId)) {
    throw new ApiError(400, 'visitId does not belong to the referenced patient');
  }
  return visit;
};

/**
 * A discount above DISCOUNT_AUTO_APPROVE_MAX_PERCENT of the bill's
 * subtotal requires `billing.discount` on top of `billing.create`/
 * `billing.update` — see config/billingStatus.js. A normal billing
 * operator can apply a routine discount; anything larger needs
 * explicit, separately-grantable authorization (§8/§22).
 */
const assertDiscountAuthorized = (actor, subtotalMinor, discountAmountMinor, discountReason) => {
  if (discountAmountMinor <= 0) return;
  const percentOfSubtotal = subtotalMinor > 0 ? (discountAmountMinor / subtotalMinor) * 100 : 0;
  if (percentOfSubtotal <= DISCOUNT_AUTO_APPROVE_MAX_PERCENT) return;

  if (!actor.permissions.includes('billing.discount')) {
    throw new ApiError(403, `A discount over ${DISCOUNT_AUTO_APPROVE_MAX_PERCENT}% of subtotal requires the billing.discount permission`);
  }
  if (!discountReason || !discountReason.trim()) {
    throw new ApiError(400, 'A reason is required for a discount over the auto-approve threshold');
  }
};

const buildItems = (rawItems) =>
  rawItems.map((item) => {
    const computed = computeLineItem(item);
    return {
      sourceType: item.sourceType,
      sourceRefId: item.sourceRefId || null,
      serviceCode: item.serviceCode,
      description: item.description,
      quantity: item.quantity,
      unitPriceMinor: item.unitPriceMinor,
      taxRatePercent: item.taxRatePercent || 0,
      ...computed,
    };
  });

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export const listBills = async (
  actor,
  { patientId, visitId, admissionId, billNo, billStatus, paymentStatus, dateFrom, dateTo, page = 1, limit = 20 },
) => {
  const filter = {};

  if (actor.role === 'patient') {
    filter.patientId = actor.patientId;
  } else if (patientId) {
    filter.patientId = patientId;
  }

  if (visitId) filter.visitId = visitId;
  if (admissionId) filter.admissionId = admissionId;
  if (billNo) filter.billNo = billNo;
  if (billStatus) filter.billStatus = billStatus;
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (dateFrom || dateTo) {
    filter.billDate = {};
    if (dateFrom) filter.billDate.$gte = new Date(`${dateFrom}T00:00:00.000Z`);
    if (dateTo) filter.billDate.$lte = new Date(`${dateTo}T23:59:59.999Z`);
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Bill.find(filter).sort({ billDate: -1 }).skip(skip).limit(limit),
    Bill.countDocuments(filter),
  ]);
  return { items, page, limit, total };
};

export const getBillById = async (actor, id) => {
  const bill = await Bill.findById(id);
  if (!bill) throw new ApiError(404, 'Bill not found');
  assertCanAccessBill(actor, bill);
  return bill;
};

export const logPrintBill = async (actor, id) => {
  const bill = await Bill.findById(id);
  if (!bill) throw new ApiError(404, 'Bill not found');
  assertCanAccessBill(actor, bill);

  auditLog('PRINT_BILL', { actorId: actor.id, billId: id, patientId: String(bill.patientId) });
  return { printed: true };
};

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export const createBill = async (payload, actor) => {
  await assertPatientExists(payload.patientId);
  await assertVisitExists(payload.visitId, payload.patientId);

  const items = payload.items && payload.items.length > 0 ? buildItems(payload.items) : [];
  const totals = computeBillTotals(items, {
    discountType: payload.discountType,
    discountValue: payload.discountValue,
  });
  assertDiscountAuthorized(actor, totals.subtotalMinor, totals.discountAmountMinor, payload.discountReason);

  const seq = await nextSequence('bill-no');
  const billNo = formatSequence('SH-BILL', seq);

  const bill = await Bill.create({
    billNo,
    patientId: payload.patientId,
    visitId: payload.visitId,
    admissionId: payload.admissionId || null,
    billDate: new Date(),
    dueDate: payload.dueDate,
    items,
    subtotalMinor: totals.subtotalMinor,
    discountType: payload.discountType || 'None',
    discountValue: payload.discountValue || 0,
    discountAmountMinor: totals.discountAmountMinor,
    discountReason: payload.discountReason,
    discountApprovedBy: totals.discountAmountMinor > 0 ? actor.id : undefined,
    taxAmountMinor: totals.taxAmountMinor,
    totalMinor: totals.totalMinor,
    paidAmountMinor: 0,
    balanceMinor: totals.totalMinor,
    billStatus: 'Draft',
    paymentStatus: 'Unpaid',
    currency: payload.currency || 'INR',
    notes: payload.notes,
    createdBy: actor.id,
  });

  auditLog('CREATE_BILL', { actorId: actor.id, billId: String(bill._id), patientId: payload.patientId });
  return bill;
};

/**
 * Draft bills accept full edits (items, discount, dueDate, notes) via
 * `billing.create`. Issued bills accept only non-financial corrections
 * (dueDate, notes) via `billing.update` — items/amounts/discount are
 * frozen once issued, per §31 ("issued bills should have restricted
 * editing"). Paid/Cancelled/Refunded bills reject all edits.
 */
export const updateBill = async (actor, id, updates) => {
  const bill = await Bill.findById(id);
  if (!bill) throw new ApiError(404, 'Bill not found');

  if (['Cancelled', 'Refunded'].includes(bill.billStatus) || bill.paymentStatus === 'Paid') {
    throw new ApiError(409, `Cannot edit a bill with status ${bill.billStatus}/${bill.paymentStatus}`);
  }

  if (bill.billStatus === 'Issued') {
    const allowed = ['dueDate', 'notes'];
    const attempted = Object.keys(updates);
    const disallowed = attempted.filter((k) => !allowed.includes(k));
    if (disallowed.length > 0) {
      throw new ApiError(409, `Only ${allowed.join('/')} can be changed on an issued bill: ${disallowed.join(', ')} not allowed`);
    }
    Object.assign(bill, updates, { updatedBy: actor.id });
    await bill.save();
    auditLog('UPDATE_BILL', { actorId: actor.id, billId: id, fields: attempted });
    return bill;
  }

  // Draft: full recompute if items/discount changed.
  const items = updates.items ? buildItems(updates.items) : bill.items;
  const discountType = updates.discountType ?? bill.discountType;
  const discountValue = updates.discountValue ?? bill.discountValue;
  const totals = computeBillTotals(items, { discountType, discountValue });
  assertDiscountAuthorized(actor, totals.subtotalMinor, totals.discountAmountMinor, updates.discountReason ?? bill.discountReason);

  bill.items = items;
  bill.discountType = discountType;
  bill.discountValue = discountValue;
  bill.discountAmountMinor = totals.discountAmountMinor;
  if (updates.discountReason !== undefined) bill.discountReason = updates.discountReason;
  if (totals.discountAmountMinor > 0) bill.discountApprovedBy = actor.id;
  bill.subtotalMinor = totals.subtotalMinor;
  bill.taxAmountMinor = totals.taxAmountMinor;
  bill.totalMinor = totals.totalMinor;
  bill.balanceMinor = totals.totalMinor - bill.paidAmountMinor;
  if (updates.dueDate !== undefined) bill.dueDate = updates.dueDate;
  if (updates.notes !== undefined) bill.notes = updates.notes;
  if (updates.admissionId !== undefined) bill.admissionId = updates.admissionId;
  bill.updatedBy = actor.id;
  await bill.save();

  auditLog('UPDATE_BILL', { actorId: actor.id, billId: id, fields: Object.keys(updates) });
  return bill;
};

export const issueBill = async (actor, id) => {
  const bill = await Bill.findById(id);
  if (!bill) throw new ApiError(404, 'Bill not found');
  if (bill.billStatus !== 'Draft') {
    throw new ApiError(409, `Cannot issue a bill with status ${bill.billStatus}`);
  }
  if (bill.items.length === 0) {
    throw new ApiError(400, 'Cannot issue a bill with no items');
  }

  const updated = await Bill.findOneAndUpdate(
    { _id: id, billStatus: 'Draft' },
    { $set: { billStatus: 'Issued', issuedAt: new Date(), issuedBy: actor.id, updatedBy: actor.id } },
    { new: true },
  );
  if (!updated) throw new ApiError(409, 'Bill status changed concurrently — reload and retry');

  auditLog('ISSUE_BILL', { actorId: actor.id, billId: id });
  return updated;
};

/**
 * Only a bill with no recorded payments can be cancelled — cancelling a
 * bill that already collected money would silently orphan that payment
 * with nothing left to apply it against. A partially/fully paid bill
 * must go through the refund workflow first.
 */
export const cancelBill = async (actor, id, reason) => {
  const bill = await Bill.findById(id);
  if (!bill) throw new ApiError(404, 'Bill not found');
  if (!['Draft', 'Issued'].includes(bill.billStatus)) {
    throw new ApiError(409, `Cannot cancel a bill with status ${bill.billStatus}`);
  }
  if (bill.paidAmountMinor > 0) {
    throw new ApiError(409, 'Cannot cancel a bill with recorded payments — refund the payments first');
  }

  const updated = await Bill.findOneAndUpdate(
    { _id: id, billStatus: bill.billStatus, paidAmountMinor: 0 },
    {
      $set: {
        billStatus: 'Cancelled',
        cancelledAt: new Date(),
        cancelledBy: actor.id,
        cancellationReason: reason,
        updatedBy: actor.id,
      },
    },
    { new: true },
  );
  if (!updated) throw new ApiError(409, 'Bill changed concurrently — reload and retry');

  auditLog('CANCEL_BILL', { actorId: actor.id, billId: id });
  return updated;
};

/**
 * Appends one server-priced item to a Draft bill and recomputes totals —
 * the shared mutation used both by a manual "add item" call and by the
 * from-lab/from-radiology/from-pharmacy source-charge endpoints.
 */
export const appendItemToBill = async (actor, billId, itemPayload) => {
  const bill = await Bill.findById(billId);
  if (!bill) throw new ApiError(404, 'Bill not found');
  if (bill.billStatus !== 'Draft') {
    throw new ApiError(409, 'Items can only be added to a Draft bill');
  }

  const [newItem] = buildItems([itemPayload]);
  const items = [...bill.items, newItem];
  const totals = computeBillTotals(items, { discountType: bill.discountType, discountValue: bill.discountValue });

  bill.items = items;
  bill.subtotalMinor = totals.subtotalMinor;
  bill.discountAmountMinor = totals.discountAmountMinor;
  bill.taxAmountMinor = totals.taxAmountMinor;
  bill.totalMinor = totals.totalMinor;
  bill.balanceMinor = totals.totalMinor - bill.paidAmountMinor;
  bill.updatedBy = actor.id;
  await bill.save();

  return { bill, item: bill.items[bill.items.length - 1] };
};
