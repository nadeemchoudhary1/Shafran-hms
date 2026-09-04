import mongoose from 'mongoose';

const correctionSchema = new mongoose.Schema(
  {
    correctedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    correctedAt: { type: Date, required: true },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    previousValues: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { _id: false },
);

// Matches DATABASE-SCHEMA.md section 12's `radiologyReports` as its own
// collection (not embedded in the request, not in Patient/Consultation),
// extended with the Step 7 task brief's explicit fields: a separate
// reporting-doctor identity, remarks, and a correction/amendment
// foundation (see Consultation.amendments / LabOrder.corrections for the
// same pattern used across every clinical module so far).
const radiologyReportSchema = new mongoose.Schema(
  {
    radiologyRequestId: { type: mongoose.Schema.Types.ObjectId, ref: 'RadiologyRequest', required: true, unique: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit', required: true },
    studyName: { type: String, required: true, trim: true },

    // The doctor who authored the report - references `users` (role:
    // "doctor"), same deviation as every other doctorId field. Not
    // necessarily the same person as the ordering doctor.
    radiologistId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reportedAt: { type: Date, required: true },

    findings: { type: String, trim: true, maxlength: 4000 },
    impression: { type: String, trim: true, maxlength: 2000 },
    remarks: { type: String, trim: true, maxlength: 1000 },

    fileIds: { type: [mongoose.Schema.Types.ObjectId], ref: 'File', default: [] },

    status: { type: String, enum: ['Draft', 'Verified'], default: 'Draft', index: true },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },

    corrections: { type: [correctionSchema], default: [] },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const RadiologyReport = mongoose.model('RadiologyReport', radiologyReportSchema);
