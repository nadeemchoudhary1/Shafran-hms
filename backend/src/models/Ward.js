import mongoose from 'mongoose';
import { WARD_TYPES } from '../config/ipdStatus.js';

const wardSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 150, unique: true },
    wardType: { type: String, enum: WARD_TYPES, default: 'General' },
    departmentCode: { type: String, trim: true, maxlength: 120 },
    floor: { type: String, trim: true, maxlength: 50 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const Ward = mongoose.model('Ward', wardSchema);
