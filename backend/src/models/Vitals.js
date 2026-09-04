import mongoose from 'mongoose';

// Append-only: a vitals reading is never edited or deleted after the
// fact — a mistaken entry gets a fresh corrected reading recorded
// alongside it, same "never silently rewrite clinical history" principle
// as Lab/Radiology result verification. No amendments[] needed here
// because there's nothing to amend in place, unlike a note or a report.
const vitalsSchema = new mongoose.Schema(
  {
    admissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission', required: true, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit', required: true },

    temperatureC: { type: Number, min: 25, max: 45 },
    heartRate: { type: Number, min: 20, max: 250 },
    respiratoryRate: { type: Number, min: 4, max: 60 },
    bpSystolic: { type: Number, min: 40, max: 260 },
    bpDiastolic: { type: Number, min: 20, max: 200 },
    spo2: { type: Number, min: 0, max: 100 },
    weightKg: { type: Number, min: 0, max: 500 },
    heightCm: { type: Number, min: 0, max: 250 },
    painScore: { type: Number, min: 0, max: 10 },
    remarks: { type: String, trim: true, maxlength: 500 },

    recordedAt: { type: Date, required: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

vitalsSchema.index({ admissionId: 1, recordedAt: -1 });

export const Vitals = mongoose.model('Vitals', vitalsSchema);
