import { Appointment } from '../models/Appointment.js';
import { Patient } from '../models/Patient.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';
import { isValidStatusTransition } from '../config/appointmentStatus.js';
import { createOrGetVisitForAppointment } from './visitService.js';

const PAST_GRACE_MS = 5 * 60 * 1000; // allow a small clock/latency margin

// Opt-in read-only population of the two reference fields a UI list/
// detail view needs a human-readable label for (patient name/MRN,
// doctor name/department) — never the default, so `patientId`/
// `doctorId` stay plain ids (the existing, already-tested API
// contract) unless a caller explicitly asks via `?populate=true`. Purely
// a read convenience; every authorization check still runs against the
// raw id values regardless of this flag.
const REF_POPULATE = [
  { path: 'patientId', select: 'name mrn' },
  { path: 'doctorId', select: 'name department' },
];
const withRefs = (query, populate) => (populate ? query.populate(REF_POPULATE) : query);

const assertCanAccessAppointment = (actor, appointment) => {
  if (actor.role === 'patient' && String(appointment.patientId) !== actor.patientId) {
    throw new ApiError(404, 'Appointment not found');
  }
  if (actor.role === 'doctor' && String(appointment.doctorId) !== actor.id) {
    throw new ApiError(404, 'Appointment not found');
  }
};

const resolveScheduledAt = (date, time) => {
  const scheduledAt = new Date(`${date}T${time}:00`);
  if (Number.isNaN(scheduledAt.getTime())) {
    throw new ApiError(400, 'Invalid appointment date/time');
  }
  return scheduledAt;
};

const assertNotInPast = (scheduledAt) => {
  if (scheduledAt.getTime() < Date.now() - PAST_GRACE_MS) {
    throw new ApiError(400, 'Appointment date/time cannot be in the past');
  }
};

const assertValidTimeRange = (time, endTime) => {
  if (endTime && endTime <= time) {
    throw new ApiError(400, 'endTime must be after time');
  }
};

const assertDoctorExists = async (doctorId) => {
  const doctor = await User.findOne({ _id: doctorId, role: 'doctor' });
  if (!doctor) {
    throw new ApiError(400, 'Referenced doctor does not exist');
  }
  if (!doctor.isActive) {
    throw new ApiError(400, 'This doctor is not currently active');
  }
  return doctor;
};

const assertPatientExists = async (patientId) => {
  const patient = await Patient.findById(patientId);
  if (!patient) {
    throw new ApiError(404, 'Patient not found');
  }
  return patient;
};

const wrapConflictError = async (fn) => {
  try {
    return await fn();
  } catch (err) {
    if (err.code === 11000 && err.keyPattern?.doctorId) {
      throw new ApiError(409, 'This doctor already has an active appointment at that time');
    }
    throw err;
  }
};

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

/**
 * Minimal staff directory for the appointment-booking doctor picker —
 * only what's needed to populate a `<select>` (id/name/department), not
 * a substitute for `/api/users` (Step 13 admin user-management). Kept
 * here rather than under `/api/users` specifically so it can be gated by
 * `appointments.view` (which receptionist/doctor/patient all hold)
 * instead of the far more sensitive `users.view`.
 */
export const listDoctors = async () =>
  User.find({ role: 'doctor', isActive: true }).select('name department designation').sort({ name: 1 });

export const listAppointments = async (
  actor,
  { patientId, doctorId, department, date, dateFrom, dateTo, status, appointmentType, populate, page = 1, limit = 20 },
) => {
  const filter = {};

  if (actor.role === 'patient') {
    filter.patientId = actor.patientId;
  } else if (patientId) {
    filter.patientId = patientId;
  }

  if (actor.role === 'doctor') {
    filter.doctorId = actor.id;
  } else if (doctorId) {
    filter.doctorId = doctorId;
  }

  if (department) filter.departmentCode = department;
  if (status) filter.status = status;
  if (appointmentType) filter.appointmentType = appointmentType;

  if (date) {
    filter.scheduledAt = { $gte: new Date(`${date}T00:00:00.000`), $lte: new Date(`${date}T23:59:59.999`) };
  } else if (dateFrom || dateTo) {
    filter.scheduledAt = {};
    if (dateFrom) filter.scheduledAt.$gte = new Date(`${dateFrom}T00:00:00.000`);
    if (dateTo) filter.scheduledAt.$lte = new Date(`${dateTo}T23:59:59.999`);
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    withRefs(Appointment.find(filter).sort({ scheduledAt: 1 }).skip(skip).limit(limit), populate),
    Appointment.countDocuments(filter),
  ]);

  return { items, page, limit, total };
};

export const getAppointmentById = async (actor, id) => {
  const appointment = await Appointment.findById(id);
  if (!appointment) {
    throw new ApiError(404, 'Appointment not found');
  }
  assertCanAccessAppointment(actor, appointment);
  return appointment;
};

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export const createAppointment = async (payload, actor) => {
  const patientId = actor.role === 'patient' ? actor.patientId : payload.patientId;
  if (!patientId) {
    throw new ApiError(400, 'patientId is required');
  }

  await assertPatientExists(patientId);
  await assertDoctorExists(payload.doctorId);

  const scheduledAt = resolveScheduledAt(payload.date, payload.time);
  assertValidTimeRange(payload.time, payload.endTime);
  assertNotInPast(scheduledAt);

  const appointment = await wrapConflictError(() =>
    Appointment.create({
      patientId,
      doctorId: payload.doctorId,
      departmentCode: payload.departmentCode,
      date: payload.date,
      time: payload.time,
      endTime: payload.endTime,
      scheduledAt,
      appointmentType: payload.appointmentType,
      visitType: payload.visitType,
      reason: payload.reason,
      notes: payload.notes,
      bookingSource: actor.role === 'patient' ? 'Self' : 'Reception',
      createdBy: actor.id,
    }),
  );

  auditLog('CREATE_APPOINTMENT', { actorId: actor.id, appointmentId: String(appointment._id), patientId: String(patientId) });

  return appointment;
};

export const rescheduleAppointment = async (actor, id, updates) => {
  const appointment = await Appointment.findById(id);
  if (!appointment) {
    throw new ApiError(404, 'Appointment not found');
  }
  assertCanAccessAppointment(actor, appointment);

  const nextDate = updates.date ?? appointment.date;
  const nextTime = updates.time ?? appointment.time;
  const nextEndTime = updates.endTime ?? appointment.endTime;

  if (updates.date || updates.time) {
    const scheduledAt = resolveScheduledAt(nextDate, nextTime);
    assertValidTimeRange(nextTime, nextEndTime);
    assertNotInPast(scheduledAt);
    appointment.scheduledAt = scheduledAt;
  }

  appointment.date = nextDate;
  appointment.time = nextTime;
  if (updates.endTime !== undefined) appointment.endTime = updates.endTime;
  if (updates.notes !== undefined) appointment.notes = updates.notes;
  appointment.updatedBy = actor.id;

  await wrapConflictError(() => appointment.save());

  auditLog('UPDATE_APPOINTMENT', { actorId: actor.id, appointmentId: id });

  return appointment;
};

const STATUS_ACTION_NAMES = {
  Confirmed: 'CONFIRM_APPOINTMENT',
  Arrived: 'CHECKIN_APPOINTMENT',
  Waiting: 'UPDATE_APPOINTMENT_STATUS',
  'In Consultation': 'START_APPOINTMENT',
  Completed: 'COMPLETE_APPOINTMENT',
  Cancelled: 'CANCEL_APPOINTMENT',
  'No-show': 'MARK_NO_SHOW',
};

export const updateAppointmentStatus = async (actor, id, nextStatus) => {
  const appointment = await Appointment.findById(id);
  if (!appointment) {
    throw new ApiError(404, 'Appointment not found');
  }
  assertCanAccessAppointment(actor, appointment);

  if (actor.role === 'patient' && nextStatus !== 'Cancelled') {
    throw new ApiError(403, 'Patients may only cancel their own appointment');
  }

  const requiredPermission = nextStatus === 'Cancelled' ? 'appointments.cancel' : 'appointments.edit';
  if (!actor.permissions.includes(requiredPermission)) {
    throw new ApiError(403, 'You do not have permission to perform this action');
  }

  const previousStatus = appointment.status;
  if (!isValidStatusTransition(previousStatus, nextStatus)) {
    throw new ApiError(400, `Cannot transition appointment from "${previousStatus}" to "${nextStatus}"`);
  }

  appointment.status = nextStatus;
  const now = new Date();
  if (nextStatus === 'Arrived') appointment.arrivedAt = now;
  if (nextStatus === 'Waiting') appointment.waitingAt = now;
  if (nextStatus === 'In Consultation') appointment.consultationStartedAt = now;
  if (nextStatus === 'Completed') appointment.completedAt = now;
  if (nextStatus === 'Cancelled') appointment.cancelledAt = now;
  if (nextStatus === 'No-show') appointment.noShowAt = now;
  appointment.updatedBy = actor.id;

  await appointment.save();

  // Check-in opens (or idempotently reuses) the patient's Visit — the
  // Appointment -> Visit link from §12.
  if (nextStatus === 'Arrived') {
    const visit = await createOrGetVisitForAppointment(appointment, actor);
    if (String(appointment.visitId) !== String(visit._id)) {
      appointment.visitId = visit._id;
      await appointment.save();
    }
  }

  auditLog(STATUS_ACTION_NAMES[nextStatus] || 'UPDATE_APPOINTMENT_STATUS', {
    actorId: actor.id,
    appointmentId: id,
    from: previousStatus,
    to: nextStatus,
  });

  return appointment;
};
