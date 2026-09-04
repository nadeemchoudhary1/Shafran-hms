import mongoose from 'mongoose';
import { NOTE_TYPES } from '../config/ipdStatus.js';

// Same amendment-foundation pattern as Consultation/LabOrder/
// RadiologyReport: the note is never overwritten in place — an edit
// appends a snapshot of the prior content to `amendments[]` and updates
// `status` to `Amended`, so the full correction history survives.
const amendmentSchema = new mongoose.Schema(
  {
    amendedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amendedAt: { type: Date, required: true },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    previousValues: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { _id: false },
);

const nursingNoteSchema = new mongoose.Schema(
  {
    admissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission', required: true, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit', required: true },

    noteType: { type: String, enum: NOTE_TYPES, default: 'General' },
    content: { type: String, required: true, trim: true, maxlength: 3000 },

    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    recordedAt: { type: Date, required: true },

    status: { type: String, enum: ['Active', 'Amended'], default: 'Active' },
    amendments: { type: [amendmentSchema], default: [] },

    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

nursingNoteSchema.index({ admissionId: 1, recordedAt: -1 });

export const NursingNote = mongoose.model('NursingNote', nursingNoteSchema);
