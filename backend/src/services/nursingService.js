import { Vitals } from '../models/Vitals.js';
import { NursingNote } from '../models/NursingNote.js';
import { Admission } from '../models/Admission.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';

// Never log clinical note content — only ids and action metadata, same
// convention as consultationService/labOrderService.

const loadAdmissionForAccess = async (actor, admissionId) => {
  const admission = await Admission.findById(admissionId);
  if (!admission) throw new ApiError(404, 'Admission not found');
  if (actor.role === 'patient' && String(admission.patientId) !== actor.patientId) {
    throw new ApiError(404, 'Admission not found');
  }
  if (actor.role === 'doctor' && String(admission.admittingDoctorId) !== actor.id) {
    throw new ApiError(404, 'Admission not found');
  }
  return admission;
};

const assertActiveAdmission = (admission) => {
  if (!['Admitted', 'Active', 'Discharge Requested'].includes(admission.status)) {
    throw new ApiError(409, `Cannot record clinical data for an admission with status ${admission.status}`);
  }
};

// ---------------------------------------------------------------------------
// Vitals
// ---------------------------------------------------------------------------

const VITAL_FIELDS = [
  'temperatureC',
  'heartRate',
  'respiratoryRate',
  'bpSystolic',
  'bpDiastolic',
  'spo2',
  'weightKg',
  'heightCm',
  'painScore',
];

export const listVitals = async (actor, admissionId, { page = 1, limit = 50 } = {}) => {
  const admission = await loadAdmissionForAccess(actor, admissionId);
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Vitals.find({ admissionId: admission._id }).sort({ recordedAt: -1 }).skip(skip).limit(limit),
    Vitals.countDocuments({ admissionId: admission._id }),
  ]);
  return { items, page, limit, total };
};

export const recordVitals = async (actor, admissionId, payload) => {
  const admission = await loadAdmissionForAccess(actor, admissionId);
  assertActiveAdmission(admission);

  if (payload.bpSystolic != null && payload.bpDiastolic != null && payload.bpSystolic <= payload.bpDiastolic) {
    throw new ApiError(400, 'bpSystolic must be greater than bpDiastolic');
  }
  if (!VITAL_FIELDS.some((f) => payload[f] != null)) {
    throw new ApiError(400, 'At least one vital reading must be provided');
  }

  const vitals = await Vitals.create({
    admissionId: admission._id,
    patientId: admission.patientId,
    visitId: admission.visitId,
    ...payload,
    recordedAt: new Date(),
    recordedBy: actor.id,
  });

  auditLog('RECORD_VITALS', { actorId: actor.id, admissionId, vitalsId: String(vitals._id) });
  return vitals;
};

// ---------------------------------------------------------------------------
// Nursing notes
// ---------------------------------------------------------------------------

export const listNursingNotes = async (actor, admissionId, { page = 1, limit = 50 } = {}) => {
  const admission = await loadAdmissionForAccess(actor, admissionId);
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    NursingNote.find({ admissionId: admission._id }).sort({ recordedAt: -1 }).skip(skip).limit(limit),
    NursingNote.countDocuments({ admissionId: admission._id }),
  ]);
  return { items, page, limit, total };
};

export const getNursingNoteById = async (actor, admissionId, noteId) => {
  const admission = await loadAdmissionForAccess(actor, admissionId);
  const note = await NursingNote.findOne({ _id: noteId, admissionId: admission._id });
  if (!note) throw new ApiError(404, 'Nursing note not found');
  return note;
};

export const createNursingNote = async (actor, admissionId, payload) => {
  const admission = await loadAdmissionForAccess(actor, admissionId);
  assertActiveAdmission(admission);

  const note = await NursingNote.create({
    admissionId: admission._id,
    patientId: admission.patientId,
    visitId: admission.visitId,
    noteType: payload.noteType,
    content: payload.content,
    authorId: actor.id,
    recordedAt: new Date(),
    status: 'Active',
  });

  auditLog('CREATE_NURSING_NOTE', { actorId: actor.id, admissionId, noteId: String(note._id) });
  return note;
};

/**
 * Amends a nursing note in place, per the same amendment-foundation
 * pattern used for Consultation/LabOrder/RadiologyReport: the prior
 * content/noteType is snapshotted into `amendments[]` before the
 * overwrite, so the correction history is never lost.
 */
export const amendNursingNote = async (actor, admissionId, noteId, { content, noteType, reason }) => {
  const admission = await loadAdmissionForAccess(actor, admissionId);
  const note = await NursingNote.findOne({ _id: noteId, admissionId: admission._id });
  if (!note) throw new ApiError(404, 'Nursing note not found');

  const previousValues = { content: note.content, noteType: note.noteType };

  note.amendments.push({
    amendedBy: actor.id,
    amendedAt: new Date(),
    reason,
    previousValues,
  });
  if (content !== undefined) note.content = content;
  if (noteType !== undefined) note.noteType = noteType;
  note.status = 'Amended';
  note.updatedBy = actor.id;
  await note.save();

  auditLog('AMEND_NURSING_NOTE', { actorId: actor.id, admissionId, noteId });
  return note;
};
