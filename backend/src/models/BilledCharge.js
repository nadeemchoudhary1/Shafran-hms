import mongoose from 'mongoose';
import { BILL_ITEM_SOURCE_TYPES } from '../config/billingStatus.js';

// Duplicate-charge prevention (§30) — one row per source record that has
// ever been billed, with a DB-level unique compound index. A second
// attempt to bill the same (sourceType, sourceId) fails the unique-index
// insert atomically, independent of any application-level race. Kept as
// its own flat collection rather than a field on the source record
// itself (LabOrder/RadiologyRequest/MedicineIssue) so Billing never has
// to write into another module's schema — see backend/README.md
// "Deviations".
const billedChargeSchema = new mongoose.Schema(
  {
    sourceType: { type: String, enum: BILL_ITEM_SOURCE_TYPES, required: true },
    sourceId: { type: mongoose.Schema.Types.ObjectId, required: true },
    billId: { type: mongoose.Schema.Types.ObjectId, ref: 'Bill', required: true },
    billItemId: { type: mongoose.Schema.Types.ObjectId, required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

billedChargeSchema.index({ sourceType: 1, sourceId: 1 }, { unique: true });

export const BilledCharge = mongoose.model('BilledCharge', billedChargeSchema);
