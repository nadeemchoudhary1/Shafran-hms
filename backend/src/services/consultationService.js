import { Consultation } from '../models/Consultation.js';
import { Diagnosis } from '../models/Diagnosis.js';
import { Visit } from '../models/Visit.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';
import { LOCKED_CONSULTATION_STATUSES } from '../config/consultationStatus.js';

// Never log clinical text (chiefComplaint, history, examination, notes,
// ...) — only ids and action metadata. Per task brief §20/§21.

const assertCanAccessConsultation = (actor, consultation) => {
  if (actor.role === 'patient' && String(consultation.patientId) !== actor.patientId) {
    throw new ApiError(404, 'Consultation not found');
  }
  if (actor.role === 'doctor' && String(consultation.doctorId) !== actor.id) {
    throw new ApiError(404, 'Consultation not found');
  }
};

const assertDoctorExists = async (doctorId) => {
  const doctor = await User.findOne({ _id: doctorId, role: 'doctor' });
  if (!doctor) {
    throw new ApiError(400, 'Referenced doctor does not exist');
  }
  return doctor;
};

const syncDiagnoses = async (consultation) => {
  await Diagnosis.deleteMany({ consultationId: consultation._id });
  if (!consultation.diagnoses || consultation.diagnoses.length === 0) return;

  await Diagnosis.insertMany(
    consultation.diagnoses.map((d) => ({
      patientId: consultation.patientId,
      visitId: consultation.visitId,
      consultationId: consultation._id,
      doctorId: consultation.doctorId,
      name: d.name,
      code: d.code,
      type: d.type,
      notes: d.notes,
      diagnosedAt: consultation.consultedAt,
    })),
  );
};

const wrapConflictError = async (fn) => {
  try {
    return await fn();
  } catch (err) {
    if (err.code === 11000 && err.keyPattern?.visitId) {
      throw new ApiError(409, 'This visit already has an active (unfinalized) consultation');
    }
    throw err;
  }
};

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export const listConsultations = async (
  actor,
  { patientId, visitId, doctorId, date, status, page = 1, limit = 20 },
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

  if (visitId) filter.visitId = visitId;
  if (status) filter.status = status;
  if (date) {
    filter.consultedAt = { $gte: new Date(`${date}T00:00:00.000`), $lte: new Date(`${date}T23:59:59.999`) };
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Consultation.find(filter).sort({ consultedAt: -1 }).skip(skip).limit(limit),
    Consultation.countDocuments(filter),
  ]);

  return { items, page, limit, total };
};

export const getConsultationById = async (actor, id) => {
  const consultation = await Consultation.findById(id);
  if (!consultation) {
    throw new ApiError(404, 'Consultation not found');
  }
  assertCanAccessConsultation(actor, consultation);

  auditLog('VIEW_SENSITIVE_CLINICAL_RECORD', {
    actorId: actor.id,
    consultationId: id,
    patientId: String(consultation.patientId),
  });

  return consultation;
};

/**
 * Patient Journey / clinical history (§16 of the Step 5 brief, §17 of
 * Step 4's): a patient's visits with each visit's consultation nested
 * under it, newest visit first. No lab/radiology/pharmacy/billing data —
 * those modules don't exist yet.
 */
export const getPatientClinicalHistory = async (actor, patientId) => {
  if (actor.role === 'patient' && patientId !== actor.patientId) {
    throw new ApiError(404, 'Patient not found');
  }

  // Step 16 audit fix: a doctor is scoped to their own consultations
  // everywhere else in this file (listConsultations/getConsultationById)
  // — this endpoint had drifted from that and returned every doctor's
  // notes for the patient. Match the same row-level rule here.
  // Same row-level rule applied to the visit container itself — a doctor
  // shouldn't see the existence of a visit they had no part in either
  // (matches listVisits' scoping in visitService.js).
  const scopedFilter = actor.role === 'doctor' ? { patientId, doctorId: actor.id } : { patientId };

  const visits = await Visit.find(scopedFilter).sort({ visitNumber: -1 });
  const consultations = await Consultation.find(scopedFilter).sort({ consultedAt: -1 });

  return visits.map((visit) => ({
    visit,
    consultations: consultations.filter((c) => String(c.visitId) === String(visit._id)),
  }));
};

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export const createConsultation = async (payload, actor) => {
  const visit = await Visit.findById(payload.visitId);
  if (!visit) {
    throw new ApiError(404, 'Visit not found');
  }

  // Never trust a doctor-supplied doctorId — always the acting doctor's
  // own id. Only admin (the other role holding consultations.create) may
  // specify one explicitly. Closes the exact attack in the task brief's
  // §12 example.
  const doctorId = actor.role === 'doctor' ? actor.id : payload.doctorId;
  if (!doctorId) {
    throw new ApiError(400, 'doctorId is required');
  }
  await assertDoctorExists(doctorId);

  // A doctor may only open a consultation for a visit they're assigned
  // to. An unassigned visit (no doctor set yet) may be claimed by whoever
  // creates the consultation.
  if (actor.role === 'doctor' && visit.doctorId && String(visit.doctorId) !== actor.id) {
    throw new ApiError(403, 'You are not authorized for this visit');
  }

  // §13: patientId/appointmentId, if supplied, must agree with the visit
  // they're being attached to — never silently trusted, never allowed to
  // cross-link to a different patient's record.
  if (payload.patientId && String(payload.patientId) !== String(visit.patientId)) {
    throw new ApiError(400, "patientId does not match the visit's patient");
  }
  if (payload.appointmentId) {
    if (!visit.appointmentId || String(visit.appointmentId) !== String(payload.appointmentId)) {
      throw new ApiError(400, "appointmentId does not match the visit's appointment");
    }
  }

  if (visit.status !== 'Open') {
    throw new ApiError(400, 'Cannot create a consultation on a closed visit');
  }

  const consultedAt = new Date();

  const consultation = await wrapConflictError(() =>
    Consultation.create({
      patientId: visit.patientId,
      visitId: visit._id,
      appointmentId: payload.appointmentId || visit.appointmentId,
      doctorId,
      consultedAt,
      chiefComplaint: payload.chiefComplaint,
      symptoms: payload.symptoms,
      history: payload.history,
      examination: payload.examination,
      assessment: payload.assessment,
      diagnosisNotes: payload.diagnosisNotes,
      diagnoses: payload.diagnoses || [],
      investigations: payload.investigations || [],
      treatmentPlan: payload.treatmentPlan,
      advice: payload.advice,
      doctorNotes: payload.doctorNotes,
      referral: payload.referral,
      notes: payload.notes,
      followUpRequired: payload.followUpRequired,
      followUpDate: payload.followUpDate,
      followUpInstructions: payload.followUpInstructions,
      treatmentResponse: payload.treatmentResponse,
      status: payload.status || 'Draft',
      createdBy: actor.id,
    }),
  );

  await syncDiagnoses(consultation);

  auditLog('CREATE_CONSULTATION', {
    actorId: actor.id,
    consultationId: String(consultation._id),
    patientId: String(consultation.patientId),
    visitId: String(visit._id),
  });

  return consultation;
};

export const updateConsultation = async (actor, id, updates) => {
  const consultation = await Consultation.findById(id);
  if (!consultation) {
    throw new ApiError(404, 'Consultation not found');
  }
  assertCanAccessConsultation(actor, consultation);

  if (LOCKED_CONSULTATION_STATUSES.includes(consultation.status)) {
    throw new ApiError(
      409,
      'This consultation is finalized and cannot be edited directly — use the amend endpoint',
    );
  }

  Object.assign(consultation, updates);
  consultation.updatedBy = actor.id;
  await consultation.save();

  if (updates.diagnoses !== undefined) {
    await syncDiagnoses(consultation);
  }

  auditLog('UPDATE_CONSULTATION', { actorId: actor.id, consultationId: id, fields: Object.keys(updates) });

  return consultation;
};

export const finalizeConsultation = async (actor, id) => {
  const consultation = await Consultation.findById(id);
  if (!consultation) {
    throw new ApiError(404, 'Consultation not found');
  }
  assertCanAccessConsultation(actor, consultation);

  if (LOCKED_CONSULTATION_STATUSES.includes(consultation.status)) {
    throw new ApiError(400, 'Consultation is already finalized');
  }

  consultation.status = 'Finalized';
  consultation.finalizedAt = new Date();
  consultation.finalizedBy = actor.id;
  consultation.updatedBy = actor.id;
  await consultation.save();

  await syncDiagnoses(consultation);

  auditLog('FINALIZE_CONSULTATION', {
    actorId: actor.id,
    consultationId: id,
    patientId: String(consultation.patientId),
  });

  return consultation;
};

export const amendConsultation = async (actor, id, { reason, changes }) => {
  const consultation = await Consultation.findById(id);
  if (!consultation) {
    throw new ApiError(404, 'Consultation not found');
  }
  assertCanAccessConsultation(actor, consultation);

  if (!LOCKED_CONSULTATION_STATUSES.includes(consultation.status)) {
    throw new ApiError(400, 'Only a finalized consultation can be amended');
  }

  const previousValues = {};
  for (const key of Object.keys(changes)) {
    previousValues[key] = consultation[key];
  }

  consultation.amendments.push({
    amendedBy: actor.id,
    amendedAt: new Date(),
    reason,
    previousValues,
  });

  Object.assign(consultation, changes);
  consultation.status = 'Amended';
  consultation.updatedBy = actor.id;
  await consultation.save();

  if (changes.diagnoses !== undefined) {
    await syncDiagnoses(consultation);
  }

  auditLog('AMEND_CONSULTATION', { actorId: actor.id, consultationId: id, fields: Object.keys(changes) });

  return consultation;
};
