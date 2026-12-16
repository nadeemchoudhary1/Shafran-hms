import mongoose from 'mongoose';
import {
  CONSULTATION_STATUSES,
  TREATMENT_RESPONSES,
  DIAGNOSIS_TYPES,
  INVESTIGATION_TYPES,
} from '../config/consultationStatus.js';

const diagnosisEntrySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    code: { type: String, trim: true, maxlength: 50 },
    type: { type: String, enum: DIAGNOSIS_TYPES, default: 'Provisional' },
    notes: { type: String, trim: true, maxlength: 500 },
  },
  { _id: false },
);

// Minimal, structured "investigation recommended" marker for future
// Lab/Radiology integration — not an order, not free-form JSON. The actual
// Laboratory/Radiology modules (order creation, results, reports) are
// later steps; this only records that the doctor flagged one.
const investigationEntrySchema = new mongoose.Schema(
  {
    type: { type: String, enum: INVESTIGATION_TYPES, required: true },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    notes: { type: String, trim: true, maxlength: 500 },
  },
  { _id: false },
);

const amendmentSchema = new mongoose.Schema(
  {
    amendedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amendedAt: { type: Date, required: true },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    // Snapshot of each changed field's value immediately before this
    // amendment was applied — the original finalized data is never
    // dropped, only ever appended around.
    previousValues: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { _id: false },
);

const consultationSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    // No `index: true` here — the partial unique index declared below
    // already indexes visitId (and duplicating it as a second plain index
    // triggers a Mongoose "duplicate schema index" warning at boot).
    visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit', required: true },
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
    // References `users` (role: "doctor") — same deviation as
    // Appointment.doctorId/Visit.doctorId, see backend/README.md.
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    consultedAt: { type: Date, required: true },

    chiefComplaint: { type: String, required: true, trim: true, maxlength: 1000 },
    symptoms: { type: String, trim: true, maxlength: 1000 },
    history: { type: String, trim: true, maxlength: 2000 },
    examination: { type: String, trim: true, maxlength: 2000 },
    assessment: { type: String, trim: true, maxlength: 2000 },

    diagnosisNotes: { type: String, trim: true, maxlength: 2000 },
    diagnoses: { type: [diagnosisEntrySchema], default: [] },
    investigations: { type: [investigationEntrySchema], default: [] },

    treatmentPlan: { type: String, trim: true, maxlength: 2000 },
    advice: { type: String, trim: true, maxlength: 2000 },
    doctorNotes: { type: String, trim: true, maxlength: 2000 },
    referral: { type: String, trim: true, maxlength: 500 },
    notes: { type: String, trim: true, maxlength: 2000 },

    followUpRequired: { type: Boolean, default: false },
    followUpDate: { type: Date },
    followUpInstructions: { type: String, trim: true, maxlength: 1000 },

    treatmentResponse: { type: String, enum: TREATMENT_RESPONSES },

    status: { type: String, enum: CONSULTATION_STATUSES, default: 'Draft', index: true },
    // Derived from `status` on every save, purely so the partial unique
    // index below can filter on it — see Appointment.isActiveSlot for the
    // same pattern and why (MongoDB partial-index filters can't use $in).
    isActiveConsultation: { type: Boolean, default: true },

    // Server-set only — never accepted from a request body.
    finalizedAt: { type: Date },
    finalizedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    amendments: { type: [amendmentSchema], default: [] },

    // Optional doctor-controlled patient-facing report visibility configuration
    patientReportConfig: {
      sharedSections: { type: [String], default: undefined },
      updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      updatedAt: { type: Date },
    },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

consultationSchema.pre('validate', function markActive(next) {
  this.isActiveConsultation = this.status === 'Draft' || this.status === 'In Progress';
  next();
});

// §22: at most one active (Draft/In Progress) consultation per visit —
// prevents a double-click/retried request from opening two concurrent
// "current" consultations for the same encounter. DB-level and atomic.
consultationSchema.index(
  { visitId: 1 },
  { unique: true, partialFilterExpression: { isActiveConsultation: true } },
);

export const Consultation = mongoose.model('Consultation', consultationSchema);
