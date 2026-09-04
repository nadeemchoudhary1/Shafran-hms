import mongoose from 'mongoose';
import {
  APPOINTMENT_STATUSES,
  APPOINTMENT_TYPES,
  APPOINTMENT_BOOKING_SOURCES,
  ACTIVE_APPOINTMENT_STATUSES,
} from '../config/appointmentStatus.js';

const appointmentSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    // References a `users` document with role: "doctor" — there is no
    // separate `doctors` collection yet (that module, with
    // specialization/fee/availability, is Step 5+ scope). See
    // backend/README.md "Deviations" for why this is `ref: 'User'`.
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    departmentCode: { type: String, trim: true },

    date: { type: String, required: true }, // display field, e.g. "2026-03-05"
    time: { type: String, required: true }, // display field, e.g. "14:30"
    endTime: { type: String },
    // Real Date derived from date+time, source of truth for sorting/
    // conflict checks/queries — never trusted from the client directly.
    scheduledAt: { type: Date, required: true, index: true },

    status: { type: String, enum: APPOINTMENT_STATUSES, default: 'Requested', index: true },
    appointmentType: { type: String, enum: APPOINTMENT_TYPES, required: true },
    // Docs' free-text "purpose of visit" field (Initial Consultation,
    // Follow-up, Lab Review, ...), distinct from appointmentType (the
    // booking mode) and bookingSource (who booked it).
    visitType: { type: String, trim: true, default: 'Initial Consultation' },
    bookingSource: { type: String, enum: APPOINTMENT_BOOKING_SOURCES, required: true },
    reason: { type: String, trim: true, maxlength: 500 },
    notes: { type: String, trim: true, maxlength: 1000 },

    // Server-generated only — never accepted from a request body.
    arrivedAt: { type: Date },
    waitingAt: { type: Date },
    consultationStartedAt: { type: Date },
    completedAt: { type: Date },
    cancelledAt: { type: Date },
    noShowAt: { type: Date },

    visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit' },

    // Derived from `status` on every save — exists purely so the partial
    // unique index below can filter on it. MongoDB partial-index filter
    // expressions only support a small operator set (equality, $exists,
    // comparisons) and NOT $in/$or, so "status is one of these 5 values"
    // can't be expressed directly; a boolean equality can.
    isActiveSlot: { type: Boolean, default: true },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

appointmentSchema.pre('validate', function markActiveSlot(next) {
  this.isActiveSlot = ACTIVE_APPOINTMENT_STATUSES.includes(this.status);
  next();
});

// Conflict guard (§21): the same doctor cannot hold two appointments at the
// exact same scheduledAt while both are still "active" (occupying the
// slot). A partial index only enforces uniqueness among documents matching
// the filter, so a cancelled/completed/no-show appointment frees the slot
// automatically — this is DB-level and atomic, not just an
// application-level pre-check that a race condition could slip past.
appointmentSchema.index(
  { doctorId: 1, scheduledAt: 1 },
  { unique: true, partialFilterExpression: { isActiveSlot: true } },
);

export const Appointment = mongoose.model('Appointment', appointmentSchema);
