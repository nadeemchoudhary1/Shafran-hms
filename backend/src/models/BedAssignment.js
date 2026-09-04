import mongoose from 'mongoose';
import { BED_ASSIGNMENT_STATUSES } from '../config/ipdStatus.js';

// The authoritative bed-occupancy history — every claim and release of a
// bed by an admission gets its own row here, never overwritten. Bed.status
// / Bed.currentAdmissionId and Admission.currentBedAssignmentId are
// denormalized fast-read caches of "whichever row here is currently
// Active"; this collection is what a "who was in bed X on date Y" or
// "full bed history for this admission" query is actually answered from.
const bedAssignmentSchema = new mongoose.Schema(
  {
    admissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission', required: true, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    wardId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ward', required: true },
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
    bedId: { type: mongoose.Schema.Types.ObjectId, ref: 'Bed', required: true, index: true },

    status: { type: String, enum: BED_ASSIGNMENT_STATUSES, default: 'Active', index: true },
    assignedAt: { type: Date, required: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    releasedAt: { type: Date },
    releasedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    // Why the assignment ended — 'Transferred', 'Discharged', 'Corrected',
    // etc. Free text; not a controlled enum since the release reason is
    // informational only, never branched on.
    releaseReason: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true },
);

// At most one Active bed assignment per admission at a time — the
// service-layer atomic bed claim is the primary defense, this is the
// DB-level backstop against a race producing two "current" rows.
bedAssignmentSchema.index(
  { admissionId: 1 },
  { unique: true, partialFilterExpression: { status: 'Active' } },
);
// Same guarantee from the bed's side — a bed can't be the current bed of
// two different Active assignments simultaneously.
bedAssignmentSchema.index(
  { bedId: 1 },
  { unique: true, partialFilterExpression: { status: 'Active' } },
);

export const BedAssignment = mongoose.model('BedAssignment', bedAssignmentSchema);
