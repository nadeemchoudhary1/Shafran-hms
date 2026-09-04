import mongoose from 'mongoose';
import { BILL_STATUSES, PAYMENT_STATUSES, BILL_ITEM_SOURCE_TYPES, DISCOUNT_TYPES } from '../config/billingStatus.js';

// Every monetary field is an integer in minor currency units (paise for
// INR) — never a float — per the task brief's explicit "avoid
// floating-point precision errors for monetary calculations" requirement.
// See backend/README.md "Money precision".
const billItemSchema = new mongoose.Schema(
  {
    sourceType: { type: String, enum: BILL_ITEM_SOURCE_TYPES, required: true },
    // Generic — deliberately no `ref`, since sourceType decides which
    // collection this points into (LabOrder, RadiologyRequest,
    // MedicineIssue, Admission, ...). Duplicate-charge prevention for
    // these is enforced by the separate BilledCharge collection, not by
    // this field.
    sourceRefId: { type: mongoose.Schema.Types.ObjectId, default: null },
    serviceCode: { type: String, trim: true, maxlength: 30 },
    description: { type: String, required: true, trim: true, maxlength: 300 },

    quantity: { type: Number, required: true, min: 1, max: 100000 },
    // Price-snapshot field — the catalog price (or source module's own
    // price) *at the moment this item was added*, per §6. Never
    // recalculated from the current catalog later.
    unitPriceMinor: { type: Number, required: true, min: 0 },
    taxRatePercent: { type: Number, default: 0, min: 0, max: 100 },

    // Server-computed, never trusted from the client.
    lineSubtotalMinor: { type: Number, required: true, min: 0 },
    lineTaxAmountMinor: { type: Number, required: true, min: 0 },
    lineTotalMinor: { type: Number, required: true, min: 0 },
  },
  { _id: true, timestamps: false },
);

const billSchema = new mongoose.Schema(
  {
    billNo: { type: String, required: true, unique: true },

    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit', required: true, index: true },
    admissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission', default: null },

    billDate: { type: Date, required: true },
    dueDate: { type: Date },

    items: { type: [billItemSchema], default: [] },

    // Server-computed aggregate fields — never accepted from the client.
    subtotalMinor: { type: Number, required: true, default: 0, min: 0 },

    discountType: { type: String, enum: DISCOUNT_TYPES, default: 'None' },
    discountValue: { type: Number, default: 0, min: 0 },
    discountAmountMinor: { type: Number, required: true, default: 0, min: 0 },
    discountReason: { type: String, trim: true, maxlength: 300 },
    discountApprovedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    taxAmountMinor: { type: Number, required: true, default: 0, min: 0 },
    totalMinor: { type: Number, required: true, default: 0, min: 0 },

    paidAmountMinor: { type: Number, required: true, default: 0, min: 0 },
    balanceMinor: { type: Number, required: true, default: 0 },

    billStatus: { type: String, enum: BILL_STATUSES, default: 'Draft', index: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'Unpaid', index: true },

    currency: { type: String, default: 'INR', maxlength: 10 },
    notes: { type: String, trim: true, maxlength: 1000 },

    issuedAt: { type: Date },
    issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    cancelledAt: { type: Date },
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    cancellationReason: { type: String, trim: true, maxlength: 500 },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

billSchema.index({ patientId: 1, billDate: -1 });
billSchema.index({ billStatus: 1, paymentStatus: 1 });

export const Bill = mongoose.model('Bill', billSchema);
