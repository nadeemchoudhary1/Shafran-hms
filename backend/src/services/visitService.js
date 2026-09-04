import { Visit } from '../models/Visit.js';
import { ApiError } from '../utils/ApiError.js';
import { nextSequence, formatSequence } from '../utils/nextSequence.js';
import { logger } from '../utils/logger.js';

const assertCanAccessVisit = (actor, visit) => {
  if (actor.role === 'patient' && String(visit.patientId) !== actor.patientId) {
    throw new ApiError(404, 'Visit not found');
  }
  if (actor.role === 'doctor' && visit.doctorId && String(visit.doctorId) !== actor.id) {
    throw new ApiError(404, 'Visit not found');
  }
};

/**
 * Opens a Visit for an appointment's check-in, or returns the existing one
 * if this appointment already has one — idempotent by design so processing
 * the same appointment's check-in twice (a double click, a retried
 * request) can never create two visits for it. `Visit.appointmentId` also
 * carries a unique sparse index as a second, DB-level guarantee under
 * concurrency.
 */
export const createOrGetVisitForAppointment = async (appointment, actor) => {
  if (appointment.visitId) {
    const existing = await Visit.findById(appointment.visitId);
    if (existing) return existing;
  }

  // Per-patient sequential ordinal (Visit #1, #2, ... for this patient) —
  // atomic via the same $inc-based counter as MRN/visitNo generation, so
  // concurrent check-ins for the same patient can never collide.
  const visitNumber = await nextSequence(`visit-seq-${appointment.patientId}`);
  const globalSeq = await nextSequence('visit-no');
  const visitNo = formatSequence('VIS', globalSeq);

  try {
    const visit = await Visit.create({
      visitNo,
      visitNumber,
      patientId: appointment.patientId,
      appointmentId: appointment._id,
      type: 'OPD',
      departmentCode: appointment.departmentCode,
      doctorId: appointment.doctorId,
      status: 'Open',
      checkedInAt: new Date(),
      createdBy: actor.id,
    });

    logger.info(
      { actorId: actor.id, patientId: String(appointment.patientId), visitId: String(visit._id), visitNo },
      'CREATE_VISIT',
    );

    return visit;
  } catch (err) {
    // Race: two concurrent check-ins for the same appointment. The unique
    // index on appointmentId rejects the second insert — fetch and return
    // the one that won instead of surfacing a 500/409 to the caller.
    if (err.code === 11000) {
      const existing = await Visit.findOne({ appointmentId: appointment._id });
      if (existing) return existing;
    }
    throw err;
  }
};

/**
 * Opens a new Visit(type:'IPD') for a fresh admission — IPD has no
 * appointment/check-in step of its own, so unlike
 * createOrGetVisitForAppointment this always creates (never reuses),
 * matching Step 4's design note that admission "completes the loop"
 * by opening its own visit rather than requiring one to pre-exist.
 */
export const createVisitForAdmission = async (patientId, doctorId, departmentCode, actor) => {
  const visitNumber = await nextSequence(`visit-seq-${patientId}`);
  const globalSeq = await nextSequence('visit-no');
  const visitNo = formatSequence('VIS', globalSeq);

  const visit = await Visit.create({
    visitNo,
    visitNumber,
    patientId,
    type: 'IPD',
    departmentCode,
    doctorId,
    status: 'Open',
    checkedInAt: new Date(),
    createdBy: actor.id,
  });

  logger.info(
    { actorId: actor.id, patientId: String(patientId), visitId: String(visit._id), visitNo },
    'CREATE_IPD_VISIT',
  );

  return visit;
};

export const listVisits = async (actor, { patientId, doctorId, department, date, type, status, page = 1, limit = 20 }) => {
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
  if (type) filter.type = type;
  if (status) filter.status = status;
  if (date) {
    const start = new Date(`${date}T00:00:00.000Z`);
    const end = new Date(`${date}T23:59:59.999Z`);
    filter.checkedInAt = { $gte: start, $lte: end };
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Visit.find(filter).sort({ visitNumber: -1, createdAt: -1 }).skip(skip).limit(limit),
    Visit.countDocuments(filter),
  ]);

  return { items, page, limit, total };
};

export const getVisitById = async (actor, id) => {
  const visit = await Visit.findById(id);
  if (!visit) {
    throw new ApiError(404, 'Visit not found');
  }
  assertCanAccessVisit(actor, visit);
  return visit;
};

/**
 * Patient Journey foundation (§17) — a patient's full visit history,
 * newest first. No consultation/lab/prescription detail exists yet; this
 * is purely the ordered container list those modules will hang off later.
 */
export const listVisitsForPatient = async (actor, patientId) => {
  if (actor.role === 'patient' && patientId !== actor.patientId) {
    throw new ApiError(404, 'Patient not found');
  }
  // Step 16 audit fix: match the same doctor row-level scoping already
  // enforced by listVisits() above — this endpoint had drifted and
  // returned every doctor's visits for the patient.
  const filter = actor.role === 'doctor' ? { patientId, doctorId: actor.id } : { patientId };
  return Visit.find(filter).sort({ visitNumber: -1 });
};
