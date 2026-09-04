import mongoose from 'mongoose';

// The catalog entry - matches DATABASE-SCHEMA.md's `medications` plus the
// Step 8 task brief's explicit extra fields (dosageForm, strength, brand,
// minStock). Batch-level stock lives in PharmacyBatch, never here.
const medicineSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    genericName: { type: String, trim: true, maxlength: 200 },
    brandName: { type: String, trim: true, maxlength: 200 },
    dosageForm: { type: String, trim: true, maxlength: 100 }, // tablet, syrup, injection, ...
    strength: { type: String, trim: true, maxlength: 50 }, // "500mg"
    unit: { type: String, trim: true, maxlength: 30, default: 'unit' },
    category: { type: String, trim: true, maxlength: 100 },
    isActive: { type: Boolean, default: true },

    minStock: { type: Number, default: 0, min: 0 },
    // Denormalized rollup of all Active batches' remainingQuantity for this
    // medicine - recomputed on every stock-changing operation so a
    // low-stock check never needs to sum batches on every read. The
    // batches themselves remain the source of truth; this is a cache.
    totalQuantity: { type: Number, default: 0, min: 0 },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

medicineSchema.index({ name: 1 });
medicineSchema.index({ genericName: 1 });

export const Medicine = mongoose.model('Medicine', medicineSchema);
