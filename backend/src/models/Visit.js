import mongoose from 'mongoose';

const visitSchema = new mongoose.Schema(
  {
    // Global, human-readable business id (VIS-000123), per
    // DATABASE-SCHEMA.md §8 — via the same counters/nextSequence()
    // mechanism as Patient MRNs.
    visitNo: { type: String, required: true, unique: true },
    // Per-patient sequential ordinal (Visit #1, #2, #3 for THIS patient) —
    // the Step 4 task brief's explicit requirement, additive to visitNo,
    // not a replacement for it. See backend/README.md "Deviations".
    visitNumber: { type: Number, required: true },

    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      sparse: true,
      unique: true,
    },
    // IPD admissions don't exist yet (Step 9+) — stored for forward
    // compatibility only, never populated or validated in this step.
    admissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission', sparse: true },

    type: { type: String, enum: ['OPD', 'IPD'], required: true, default: 'OPD' },
    departmentCode: { type: String, trim: true },
    // Same `ref: 'User'` deviation as Appointment.doctorId — see
    // backend/README.md.
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    status: { type: String, enum: ['Open', 'Closed'], default: 'Open', index: true },
    checkedInAt: { type: Date },
    closedAt: { type: Date },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

visitSchema.index({ patientId: 1, visitNumber: 1 }, { unique: true });

export const Visit = mongoose.model('Visit', visitSchema);
