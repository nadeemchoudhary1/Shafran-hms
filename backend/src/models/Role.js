import mongoose from 'mongoose';
import { ROLE_KEYS } from '../config/permissionCatalog.js';

const roleSchema = new mongoose.Schema(
  {
    key: { type: String, enum: ROLE_KEYS, required: true, unique: true },
    label: { type: String, required: true },
    defaultPermissions: { type: [String], default: [] },
    protected: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const Role = mongoose.model('Role', roleSchema);
