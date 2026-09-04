import mongoose from 'mongoose';
import { PAYMENT_METHODS } from '../config/billingStatus.js';

// Never the payment itself — a refund is an explicit reversal record
// appended here, per §15 ("do NOT simply delete the payment"). The
// original payment's amountMinor is never altered.
const refundSchema = new mongoose.Schema(
  {
    amountMinor: { type: Number, required: true, min: 1 },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    authorizedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    refundedAt: { type: Date, required: true },
  },
  { _id: false },
);

const paymentSchema = new mongoose.Schema(
  {
    receiptNo: { type: String, required: true, unique: true },

    billId: { type: mongoose.Schema.Types.ObjectId, ref: 'Bill', required: true, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit', required: true },

    amountMinor: { type: Number, required: true, min: 1 },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    // External reference (bank/UPI txn id, card auth code, ...) — free
    // text, purely informational, never treated as authoritative for
    // duplicate-detection or reconciliation. Never a card/account number
    // or CVV — see backend/README.md "Financial data privacy".
    referenceNumber: { type: String, trim: true, maxlength: 100 },

    receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    paidAt: { type: Date, required: true },
    notes: { type: String, trim: true, maxlength: 500 },

    refunds: { type: [refundSchema], default: [] },
    // Derived from refunds[] on every refund — the source of truth is
    // still the refunds array; this is a fast-read cache.
    refundedAmountMinor: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['Completed', 'Partially Refunded', 'Refunded'], default: 'Completed' },
  },
  { timestamps: true },
);

paymentSchema.index({ billId: 1, paidAt: -1 });

export const Payment = mongoose.model('Payment', paymentSchema);
