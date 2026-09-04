import mongoose from 'mongoose';
import { Bill } from '../models/Bill.js';
import { Payment } from '../models/Payment.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';
import { nextSequence, formatSequence } from '../utils/nextSequence.js';
import { PAYABLE_BILL_STATUSES } from '../config/billingStatus.js';

// Never log amount/method/reference detail — only ids and action
// metadata (§25: "no payment details in normal request logs").

const assertCanAccessPayment = (actor, payment) => {
  if (actor.role === 'patient' && String(payment.patientId) !== actor.patientId) {
    throw new ApiError(404, 'Payment not found');
  }
};

// A single aggregation-pipeline update recomputes paidAmountMinor,
// balanceMinor, and paymentStatus in one atomic, race-safe operation —
// the $expr guard in the filter is what makes "payment greater than
// outstanding balance" and "two concurrent payments over-collecting"
// both impossible, without needing a multi-document transaction. Same
// atomic-conditional-update strategy as Steps 8/9 (mongodb-memory-server's
// standalone test instance doesn't support multi-doc transactions — see
// backend/README.md "Deviations").
const applyPaymentToBill = async (billId, amountMinor, actorId) =>
  Bill.findOneAndUpdate(
    {
      _id: billId,
      billStatus: 'Issued',
      $expr: { $lte: [{ $add: ['$paidAmountMinor', amountMinor] }, '$totalMinor'] },
    },
    [
      { $set: { paidAmountMinor: { $add: ['$paidAmountMinor', amountMinor] } } },
      { $set: { balanceMinor: { $subtract: ['$totalMinor', '$paidAmountMinor'] } } },
      {
        $set: {
          paymentStatus: {
            $switch: {
              branches: [
                { case: { $lte: ['$paidAmountMinor', 0] }, then: 'Unpaid' },
                { case: { $gte: ['$paidAmountMinor', '$totalMinor'] }, then: 'Paid' },
              ],
              default: 'Partially Paid',
            },
          },
        },
      },
      { $set: { updatedBy: new mongoose.Types.ObjectId(actorId) } },
    ],
    { new: true },
  );

const reversePaymentOnBill = async (billId, amountMinor, actorId) =>
  Bill.findOneAndUpdate(
    { _id: billId },
    [
      {
        $set: {
          paidAmountMinor: { $max: [0, { $subtract: ['$paidAmountMinor', amountMinor] }] },
        },
      },
      { $set: { balanceMinor: { $subtract: ['$totalMinor', '$paidAmountMinor'] } } },
      {
        $set: {
          paymentStatus: {
            $switch: {
              branches: [
                { case: { $lte: ['$paidAmountMinor', 0] }, then: 'Unpaid' },
                { case: { $gte: ['$paidAmountMinor', '$totalMinor'] }, then: 'Paid' },
              ],
              default: 'Partially Paid',
            },
          },
        },
      },
      { $set: { updatedBy: new mongoose.Types.ObjectId(actorId) } },
    ],
    { new: true },
  );

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export const listPayments = async (actor, { patientId, billId, method, dateFrom, dateTo, page = 1, limit = 20 }) => {
  const filter = {};
  if (actor.role === 'patient') {
    filter.patientId = actor.patientId;
  } else if (patientId) {
    filter.patientId = patientId;
  }
  if (billId) filter.billId = billId;
  if (method) filter.method = method;
  if (dateFrom || dateTo) {
    filter.paidAt = {};
    if (dateFrom) filter.paidAt.$gte = new Date(`${dateFrom}T00:00:00.000Z`);
    if (dateTo) filter.paidAt.$lte = new Date(`${dateTo}T23:59:59.999Z`);
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Payment.find(filter).sort({ paidAt: -1 }).skip(skip).limit(limit),
    Payment.countDocuments(filter),
  ]);
  return { items, page, limit, total };
};

export const getPaymentById = async (actor, id) => {
  const payment = await Payment.findById(id);
  if (!payment) throw new ApiError(404, 'Payment not found');
  assertCanAccessPayment(actor, payment);
  return payment;
};

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export const recordPayment = async (actor, billId, { amountMinor, method, referenceNumber, notes }) => {
  const bill = await Bill.findById(billId);
  if (!bill) throw new ApiError(404, 'Bill not found');
  if (!PAYABLE_BILL_STATUSES.includes(bill.billStatus)) {
    throw new ApiError(409, `Cannot record a payment against a bill with status ${bill.billStatus}`);
  }
  if (amountMinor > bill.balanceMinor) {
    throw new ApiError(400, 'Payment amount exceeds the outstanding balance');
  }

  const updatedBill = await applyPaymentToBill(billId, amountMinor, actor.id);
  if (!updatedBill) {
    // Either the bill's status changed concurrently, or a concurrent
    // payment already consumed enough of the balance that this one would
    // now overpay — re-check to report the right error.
    const fresh = await Bill.findById(billId);
    if (!fresh || fresh.billStatus !== 'Issued') {
      throw new ApiError(409, 'Bill status changed concurrently — reload and retry');
    }
    throw new ApiError(400, 'Payment amount exceeds the outstanding balance');
  }

  const seq = await nextSequence('payment-receipt-no');
  const receiptNo = formatSequence('RCPT', seq);

  let payment;
  try {
    payment = await Payment.create({
      receiptNo,
      billId,
      patientId: bill.patientId,
      visitId: bill.visitId,
      amountMinor,
      method,
      referenceNumber,
      receivedBy: actor.id,
      paidAt: new Date(),
      notes,
    });
  } catch (err) {
    // Compensate: the bill's paid amount was already incremented above —
    // if the Payment document itself failed to save, reverse that
    // increment rather than leaving the bill overstated with no matching
    // payment record. Same "claim, then compensate on failure" pattern
    // used in Step 8/9's stock/bed mutations.
    await reversePaymentOnBill(billId, amountMinor, actor.id);
    throw err;
  }

  auditLog('CREATE_PAYMENT', { actorId: actor.id, billId, paymentId: String(payment._id) });
  return { payment, bill: await Bill.findById(billId) };
};

export const refundPayment = async (actor, paymentId, { amountMinor, reason }) => {
  const payment = await Payment.findById(paymentId);
  if (!payment) throw new ApiError(404, 'Payment not found');

  const netAvailable = payment.amountMinor - payment.refundedAmountMinor;
  if (amountMinor > netAvailable) {
    throw new ApiError(400, 'Refund amount exceeds the amount still available to refund on this payment');
  }

  const refundedAt = new Date();
  const updatedPayment = await Payment.findOneAndUpdate(
    {
      _id: paymentId,
      $expr: { $lte: [{ $add: ['$refundedAmountMinor', amountMinor] }, '$amountMinor'] },
    },
    [
      { $set: { refundedAmountMinor: { $add: ['$refundedAmountMinor', amountMinor] } } },
      {
        $set: {
          status: {
            $cond: [{ $gte: ['$refundedAmountMinor', '$amountMinor'] }, 'Refunded', 'Partially Refunded'],
          },
        },
      },
      {
        $set: {
          refunds: {
            $concatArrays: [
              '$refunds',
              [{ amountMinor, reason, authorizedBy: new mongoose.Types.ObjectId(actor.id), refundedAt }],
            ],
          },
        },
      },
    ],
    { new: true },
  );
  if (!updatedPayment) {
    throw new ApiError(409, 'Payment changed concurrently — reload and retry');
  }

  const updatedBill = await reversePaymentOnBill(payment.billId, amountMinor, actor.id);

  // If the bill's paid amount has fully returned to zero via this
  // reversal, reflect that at the bill-lifecycle level too.
  if (updatedBill && updatedBill.paidAmountMinor === 0 && updatedBill.billStatus === 'Issued') {
    await Bill.updateOne({ _id: payment.billId }, { $set: { billStatus: 'Refunded' } });
  }

  auditLog('REFUND_PAYMENT', { actorId: actor.id, paymentId, billId: String(payment.billId) });
  return { payment: updatedPayment, bill: await Bill.findById(payment.billId) };
};
