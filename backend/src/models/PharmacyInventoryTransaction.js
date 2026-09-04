import mongoose from 'mongoose';
import { TRANSACTION_TYPES } from '../config/pharmacyStatus.js';

// Append-only ledger - every stock-changing operation writes exactly one
// of these. Never edited after creation.
const pharmacyInventoryTransactionSchema = new mongoose.Schema(
  {
    medicineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true, index: true },
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'PharmacyBatch', required: true, index: true },
    transactionType: { type: String, enum: TRANSACTION_TYPES, required: true },

    quantity: { type: Number, required: true }, // signed: +in, -out
    previousStock: { type: Number, required: true, min: 0 },
    newStock: { type: Number, required: true, min: 0 },

    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient' },
    prescriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Prescription' },
    issueId: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicineIssue' },

    reason: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true },
);

pharmacyInventoryTransactionSchema.index({ createdAt: -1 });

export const PharmacyInventoryTransaction = mongoose.model(
  'PharmacyInventoryTransaction',
  pharmacyInventoryTransactionSchema,
);
