import mongoose from 'mongoose';
import { TRANSACTION_TYPES } from '../config/hospitalInventoryStatus.js';

// Append-only history — never edited or deleted after creation. See
// backend/README.md "Hospital Inventory".
const hospitalInventoryTransactionSchema = new mongoose.Schema(
  {
    itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'HospitalInventoryItem', required: true, index: true },
    transactionType: { type: String, enum: TRANSACTION_TYPES, required: true, index: true },

    quantity: { type: Number, min: 0 },
    previousQuantity: { type: Number, required: true, min: 0 },
    newQuantity: { type: Number, required: true, min: 0 },
    previousStatus: { type: String },
    newStatus: { type: String },

    fromLocation: { type: String, trim: true, maxlength: 150 },
    toLocation: { type: String, trim: true, maxlength: 150 },
    fromDepartment: { type: String, trim: true, maxlength: 120 },
    toDepartment: { type: String, trim: true, maxlength: 120 },

    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    reason: { type: String, trim: true, maxlength: 500 },
    reference: { type: String, trim: true, maxlength: 200 },
    notes: { type: String, trim: true, maxlength: 500 },

    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    timestamp: { type: Date, required: true },
  },
  { timestamps: true },
);

hospitalInventoryTransactionSchema.index({ itemId: 1, timestamp: -1 });

export const HospitalInventoryTransaction = mongoose.model(
  'HospitalInventoryTransaction',
  hospitalInventoryTransactionSchema,
);
