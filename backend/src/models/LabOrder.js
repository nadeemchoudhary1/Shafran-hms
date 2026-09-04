import mongoose from 'mongoose';
import { LAB_ORDER_STATUSES, LAB_PRIORITIES, ABNORMAL_FLAGS } from '../config/labStatus.js';

const labTestEntrySchema = new mongoose.Schema(
  {
    catalogId: { type: mongoose.Schema.Types.ObjectId, ref: 'LabTestCatalog' },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    code: { type: String, trim: true, maxlength: 30 },

    // Populated by PATCH /:id/results — absent until then.
    resultValue: { type: String, trim: true, maxlength: 500 },
    unit: { type: String, trim: true, maxlength: 30 },
    referenceRange: { type: String, trim: true, maxlength: 200 },
    abnormalFlag: { type: String, enum: ABNORMAL_FLAGS },
    remarks: { type: String, trim: true, maxlength: 500 },
    resultEnteredAt: { type: Date },
    resultEnteredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: false },
);

const correctionSchema = new mongoose.Schema(
  {
    correctedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    correctedAt: { type: Date, required: true },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    previousValues: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { _id: false },
);

const labOrderSchema = new mongoose.Schema(
  {
    orderNo: { type: String, required: true, unique: true },

    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit', required: true, index: true },
    consultationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Consultation' },
    // References `users` (role: "doctor") — same deviation as
    // Appointment/Visit/Consultation doctorId fields, see
    // backend/README.md.
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    departmentCode: { type: String, trim: true },

    orderedAt: { type: Date, required: true },
    tests: {
      type: [labTestEntrySchema],
      validate: { validator: (v) => Array.isArray(v) && v.length > 0, message: 'At least one test is required' },
    },
    priority: { type: String, enum: LAB_PRIORITIES, default: 'Routine' },
    clinicalIndication: { type: String, trim: true, maxlength: 1000 },

    status: { type: String, enum: LAB_ORDER_STATUSES, default: 'Pending', index: true },

    sample: {
      accessionNumber: { type: String, unique: true, sparse: true },
      sampleType: { type: String, trim: true, maxlength: 100 },
      collectedAt: { type: Date },
      collectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      remarks: { type: String, trim: true, maxlength: 500 },
    },

    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
    reportReadyAt: { type: Date },

    // Represented separately from lab verification (§11) — a doctor
    // acknowledging they've reviewed a Report Ready result is not the
    // same act as the lab verifying it.
    doctorReviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    doctorReviewedAt: { type: Date },

    corrections: { type: [correctionSchema], default: [] },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const LabOrder = mongoose.model('LabOrder', labOrderSchema);
