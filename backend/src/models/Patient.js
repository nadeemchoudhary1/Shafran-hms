import mongoose from 'mongoose';

const patientSchema = new mongoose.Schema(
  {
    mrn: { type: String, required: true, unique: true },

    name: { type: String, required: true, trim: true },
    gender: { type: String, enum: ['Male', 'Female', 'Other'], required: true },
    dob: { type: Date },

    phone: { type: String, trim: true, index: true },
    // Digits-only copy of `phone`, used for normalized lookup/dedup so
    // "+992 (900) 12-34-56" and "992900123456" match the same patient.
    phoneNormalized: { type: String, index: true },
    whatsapp: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true, index: true },

    nationality: { type: String, trim: true },
    country: { type: String, trim: true },
    preferredLanguage: { type: String, trim: true },
    address: { type: String, trim: true },
    emergencyContact: { type: String, trim: true },
    passportId: { type: String, trim: true, index: true, sparse: true },

    referredBy: { type: String, trim: true, default: 'Self' },
    // Free-text for now — DATABASE-SCHEMA.md models this as a ref to a
    // `departments` collection, which doesn't exist yet (no departments
    // module has been built). Same deviation already made for
    // users.department in Step 2.
    departmentCode: { type: String, trim: true },
    // Doctor model doesn't exist yet either (Step 5+) — stored for forward
    // compatibility, never populated or validated against a collection
    // until that module lands.
    primaryDoctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' },

    status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },

    // Reception-created vs. self-registered via the public endpoint —
    // matches API-SPECIFICATION.md's `registrationChannel: "Reception"`.
    registrationChannel: { type: String, enum: ['Reception', 'Self'], required: true },

    // Back-reference to the linked portal login, if any. A Patient can
    // exist with no User (walk-in, no account) or exactly one User
    // (self-registered, or later linked) — see ARCHITECTURE.md §7.
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', sparse: true, unique: true },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

patientSchema.virtual('age').get(function computeAge() {
  if (!this.dob) return undefined;
  const diffMs = Date.now() - this.dob.getTime();
  return Math.max(0, Math.floor(diffMs / (365.25 * 24 * 60 * 60 * 1000)));
});

patientSchema.set('toJSON', { virtuals: true });

patientSchema.pre('validate', function normalizePhone(next) {
  if (this.phone) {
    this.phoneNormalized = this.phone.replace(/\D/g, '');
  }
  next();
});

export const Patient = mongoose.model('Patient', patientSchema);
