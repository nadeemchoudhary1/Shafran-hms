import mongoose from 'mongoose';
import { RADIOLOGY_STATUSES, RADIOLOGY_PRIORITIES, RADIOLOGY_MODALITIES } from '../config/radiologyStatus.js';

const radiologyRequestSchema = new mongoose.Schema(
  {
    requestNo: { type: String, required: true, unique: true },

    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit', required: true, index: true },
    consultationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Consultation' },
    // References `users` (role: "doctor") - same deviation as every other
    // clinical module's doctorId field, see backend/README.md.
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    departmentCode: { type: String, trim: true },

    modality: { type: String, enum: RADIOLOGY_MODALITIES, required: true },
    studyCatalogId: { type: mongoose.Schema.Types.ObjectId, ref: 'RadiologyStudyCatalog' },
    studyName: { type: String, required: true, trim: true, maxlength: 200 },
    clinicalIndication: { type: String, trim: true, maxlength: 1000 },
    priority: { type: String, enum: RADIOLOGY_PRIORITIES, default: 'Routine' },

    requestedAt: { type: Date, required: true },
    scheduledAt: { type: Date },

    status: { type: String, enum: RADIOLOGY_STATUSES, default: 'Requested', index: true },

    imagingCompletedAt: { type: Date },
    imagingCompletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    reportId: { type: mongoose.Schema.Types.ObjectId, ref: 'RadiologyReport' },

    doctorReviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    doctorReviewedAt: { type: Date },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const RadiologyRequest = mongoose.model('RadiologyRequest', radiologyRequestSchema);
