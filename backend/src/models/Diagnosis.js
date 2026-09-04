import mongoose from 'mongoose';
import { DIAGNOSIS_TYPES } from '../config/consultationStatus.js';

// A thin, queryable index over consultations.diagnoses — per
// DATABASE-SCHEMA.md §10, so "this patient's diagnosis history" is one
// indexed query instead of a full scan of consultations. The full
// clinical note stays on the Consultation; this collection exists purely
// for lookup, and is written/re-synced alongside it, never edited
// directly.
const diagnosisSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit', required: true },
    consultationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Consultation', required: true, index: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    name: { type: String, required: true, trim: true, maxlength: 200 },
    code: { type: String, trim: true, maxlength: 50 },
    type: { type: String, enum: DIAGNOSIS_TYPES, default: 'Provisional' },
    notes: { type: String, trim: true, maxlength: 500 },

    diagnosedAt: { type: Date, required: true },
  },
  { timestamps: true },
);

export const Diagnosis = mongoose.model('Diagnosis', diagnosisSchema);
