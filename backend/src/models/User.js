import mongoose from 'mongoose';
import { ROLE_KEYS } from '../config/permissionCatalog.js';

const permissionOverridesSchema = new mongoose.Schema(
  {
    add: { type: [String], default: [] },
    remove: { type: [String], default: [] },
  },
  // `remove` collides with Mongoose's built-in Document#remove method name.
  // The field name itself matches DATABASE-SCHEMA.md /
  // AUTHORIZATION-MATRIX.md exactly (`{ add, remove }`), and nothing in
  // this codebase calls `.remove()` on a permissionOverrides subdocument,
  // so the collision is harmless here — suppress the warning rather than
  // rename the field away from the documented shape.
  { _id: false, suppressReservedKeysWarning: true },
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true,
    },
    phone: { type: String, trim: true, index: true, sparse: true },

    passwordHash: { type: String, required: true, select: false },
    pin: { type: String, select: false },

    role: { type: String, enum: ROLE_KEYS, required: true, index: true },
    permissionOverrides: { type: permissionOverridesSchema, default: () => ({ add: [], remove: [] }) },

    department: { type: String, trim: true },
    designation: { type: String, trim: true },

    staffStatus: {
      type: String,
      enum: ['Active', 'On Leave', 'Suspended'],
      default: 'Active',
    },
    isActive: { type: Boolean, default: true },

    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', sparse: true, unique: true },

    initials: { type: String, trim: true },
    lastLoginAt: { type: Date },

    forcePasswordChange: { type: Boolean, default: false },

    failedLoginAttempts: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, select: false },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.passwordHash;
    delete ret.pin;
    delete ret.failedLoginAttempts;
    delete ret.lockUntil;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
