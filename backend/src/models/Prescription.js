import mongoose from 'mongoose';
import { PRESCRIPTION_STATUSES } from '../config/pharmacyStatus.js';

// Embedded line items - a prescription's items are never queried
// independently of the prescription, matching DATABASE-SCHEMA.md's
// `medicines: [...]` on `prescriptions`. `dispensedQuantity` is the only
// field the pharmacy side ever mutates on this document - never the
// clinical fields (medicine/dose/frequency/etc), which stay whatever the
// doctor prescribed.
const prescriptionItemSchema = new mongoose.Schema(
  {
    medicineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    genericName: { type: String, trim: true, maxlength: 200 },
    strength: { type: String, trim: true, maxlength: 50 },
    dosage: { type: String, trim: true, maxlength: 100 },
    frequency: { type: String, trim: true, maxlength: 100 },
    route: { type: String, trim: true, maxlength: 50 },
    duration: { type: String, trim: true, maxlength: 100 },
    quantity: { type: Number, required: true, min: 1 },
    unit: { type: String, trim: true, maxlength: 30 },
    instructions: { type: String, trim: true, maxlength: 500 },
    notes: { type: String, trim: true, maxlength: 500 },

    // Cumulative quantity issued across all MedicineIssues against this
    // line - server-maintained only, never accepted from a request body.
    dispensedQuantity: { type: Number, default: 0, min: 0 },
  },
  { _id: true },
);

const prescriptionSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit', required: true, index: true },
    consultationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Consultation', required: true },
    // References `users` (role: "doctor") - same deviation as every other
    // clinical module's doctorId field, see backend/README.md.
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    prescribedAt: { type: Date, required: true },
    status: { type: String, enum: PRESCRIPTION_STATUSES, default: 'Draft', index: true },

    instructions: { type: String, trim: true, maxlength: 1000 },
    notes: { type: String, trim: true, maxlength: 1000 },
    items: {
      type: [prescriptionItemSchema],
      validate: { validator: (v) => Array.isArray(v) && v.length > 0, message: 'At least one item is required' },
    },

    finalizedAt: { type: Date },
    finalizedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const Prescription = mongoose.model('Prescription', prescriptionSchema);
