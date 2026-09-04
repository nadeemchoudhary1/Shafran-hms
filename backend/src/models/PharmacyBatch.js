import mongoose from 'mongoose';
import { BATCH_STATUSES } from '../config/pharmacyStatus.js';

const pharmacyBatchSchema = new mongoose.Schema(
  {
    medicineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true, index: true },
    batchNumber: { type: String, required: true, trim: true, maxlength: 100 },
    expiryDate: { type: Date, required: true, index: true },
    supplier: { type: String, trim: true, maxlength: 200 },

    purchasePrice: { type: Number, required: true, min: 0 },
    issuePrice: { type: Number, required: true, min: 0 },

    quantity: { type: Number, required: true, min: 0 }, // originally received
    remainingQuantity: { type: Number, required: true, min: 0 },
    minStock: { type: Number, default: 0, min: 0 },

    receivedDate: { type: Date, required: true },
    location: { type: String, trim: true, maxlength: 200 },
    status: { type: String, enum: BATCH_STATUSES, default: 'Active' },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

// A medicine can't have two batches sharing the same batch number - matches
// DATABASE-SCHEMA.md's compound unique index exactly.
pharmacyBatchSchema.index({ medicineId: 1, batchNumber: 1 }, { unique: true });

export const PharmacyBatch = mongoose.model('PharmacyBatch', pharmacyBatchSchema);
