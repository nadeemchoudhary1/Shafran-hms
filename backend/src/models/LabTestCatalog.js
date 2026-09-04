import mongoose from 'mongoose';

// A basic, admin-editable catalog of orderable test names — so a lab
// order's tests aren't free-typed strings with no canonical list, and
// future modules (billing line items, reference-range lookups) have
// something stable to key off. Deliberately simple: no external medical
// coding database, no per-test workflow logic.
const labTestCatalogSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    code: { type: String, trim: true, uppercase: true, unique: true, sparse: true, maxlength: 30 },
    category: { type: String, trim: true, maxlength: 100 },
    specimenType: { type: String, trim: true, maxlength: 100 },
    unit: { type: String, trim: true, maxlength: 30 },
    referenceRange: { type: String, trim: true, maxlength: 200 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const LabTestCatalog = mongoose.model('LabTestCatalog', labTestCatalogSchema);
