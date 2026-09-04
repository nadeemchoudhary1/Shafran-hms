import mongoose from 'mongoose';
import { RADIOLOGY_MODALITIES } from '../config/radiologyStatus.js';

// A simple, admin-editable catalog of orderable studies - deliberately
// not over-engineered (no per-modality workflow logic, no external
// coding database).
const radiologyStudyCatalogSchema = new mongoose.Schema(
  {
    modality: { type: String, enum: RADIOLOGY_MODALITIES, required: true },
    studyName: { type: String, required: true, trim: true, maxlength: 200 },
    code: { type: String, trim: true, uppercase: true, unique: true, sparse: true, maxlength: 30 },
    description: { type: String, trim: true, maxlength: 500 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const RadiologyStudyCatalog = mongoose.model('RadiologyStudyCatalog', radiologyStudyCatalogSchema);
