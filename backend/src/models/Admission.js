import mongoose from 'mongoose';
import { ADMISSION_STATUSES, ADMISSION_TYPES } from '../config/ipdStatus.js';

const admissionSchema = new mongoose.Schema(
  {
    admissionNo: { type: String, required: true, unique: true },

    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    // IPD admission opens (and owns) a Visit(type:'IPD') of its own — see
    // visitService.createVisitForAdmission — completing the loop
    // Step 4's design doc flagged as pending. Same `ref: 'User'` deviation
    // as every other doctorId field — see backend/README.md.
    visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit', required: true, unique: true },
    admittingDoctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    admissionType: { type: String, enum: ADMISSION_TYPES, default: 'Elective' },
    departmentCode: { type: String, trim: true, maxlength: 120 },
    reason: { type: String, required: true, trim: true, maxlength: 1000 },
    diagnosis: { type: String, trim: true, maxlength: 1000 },

    admissionDateTime: { type: Date, required: true },

    status: { type: String, enum: ADMISSION_STATUSES, default: 'Requested', index: true },

    // Denormalized "current bed" — the fast-read mirror of whichever
    // BedAssignment row is currently Active for this admission. Null until
    // a bed is first assigned.
    currentBedAssignmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'BedAssignment', default: null },
    currentWardId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ward', default: null },
    currentRoomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', default: null },
    currentBedId: { type: mongoose.Schema.Types.ObjectId, ref: 'Bed', default: null },

    dischargeDateTime: { type: Date },
    dischargeReason: { type: String, trim: true, maxlength: 1000 },
    dischargeSummary: { type: String, trim: true, maxlength: 3000 },
    dischargedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    cancelReason: { type: String, trim: true, maxlength: 500 },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const Admission = mongoose.model('Admission', admissionSchema);
