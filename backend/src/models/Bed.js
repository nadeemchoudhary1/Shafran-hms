import mongoose from 'mongoose';
import { BED_STATUSES } from '../config/ipdStatus.js';

const bedSchema = new mongoose.Schema(
  {
    wardId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ward', required: true, index: true },
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
    bedNumber: { type: String, required: true, trim: true, maxlength: 50 },
    bedType: { type: String, trim: true, maxlength: 100 },
    status: { type: String, enum: BED_STATUSES, default: 'Available', index: true },
    // Denormalized pointer to whichever Admission currently occupies this
    // bed — mirrors DATABASE-SCHEMA.md §15's `beds.currentAdmissionId` and
    // is what the atomic findOneAndUpdate({_id,status:'Available'}) claim
    // sets in the same update as status:'Occupied'. BedAssignment remains
    // the source of truth for history; this is a fast-read cache only.
    currentAdmissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission', default: null },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

// A bed number only has to be unique within its own room.
bedSchema.index({ roomId: 1, bedNumber: 1 }, { unique: true });

export const Bed = mongoose.model('Bed', bedSchema);
