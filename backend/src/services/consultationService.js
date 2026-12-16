import { Consultation } from '../models/Consultation.js';
import { Diagnosis } from '../models/Diagnosis.js';
import { Visit } from '../models/Visit.js';
import { User } from '../models/User.js';
import { Patient } from '../models/Patient.js';
import { Prescription } from '../models/Prescription.js';
import { LabOrder } from '../models/LabOrder.js';
import { RadiologyRequest } from '../models/RadiologyRequest.js';
import { RadiologyReport } from '../models/RadiologyReport.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';
import { LOCKED_CONSULTATION_STATUSES } from '../config/consultationStatus.js';
import { DEFAULT_PATIENT_REPORT_SECTIONS } from '../validators/consultation.validator.js';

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

  const visits = await Visit.find(scopedFilter).sort({ visitNumber: -1 }).populate('doctorId', 'name department');
  let consultationsQuery = Consultation.find(scopedFilter).sort({ consultedAt: -1 }).populate('doctorId', 'name department');

  // Critical Data Privacy: Never expose raw clinical consultation fields (history, examination,
  // diagnoses, doctorNotes, treatmentPlan, etc.) to a patient-role caller here. The patient
  // receives only safe metadata; full clinical findings are only accessible via the doctor-controlled,
  // filtered patient-facing report (GET /api/patients/consultations/:id/report).
  if (actor.role === 'patient') {
    consultationsQuery = consultationsQuery.select(
      '_id visitId patientId doctorId consultedAt status treatmentResponse followUpDate patientReportConfig'
    );
  }

  const consultations = await consultationsQuery;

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

export const updatePatientReportConfig = async (actor, id, { sharedSections }) => {
  const consultation = await Consultation.findById(id);
  if (!consultation) {
    throw new ApiError(404, 'Consultation not found');
  }
  assertCanAccessConsultation(actor, consultation);

  const previousSections = consultation.patientReportConfig?.sharedSections || DEFAULT_PATIENT_REPORT_SECTIONS;

  consultation.patientReportConfig = {
    sharedSections,
    updatedBy: actor.id,
    updatedAt: new Date(),
  };

  await consultation.save();

  auditLog('UPDATE_PATIENT_REPORT_CONFIG', {
    actorId: actor.id,
    consultationId: id,
    patientId: String(consultation.patientId),
    previousSections,
    sharedSections,
  });

  return consultation;
};

export const getPatientConsultationReport = async (actor, id) => {
  const consultation = await Consultation.findById(id);
  if (!consultation) {
    throw new ApiError(404, 'Consultation not found');
  }

  // Row-level / Ownership security check:
  if (actor.role === 'patient') {
    if (!actor.patientId || String(actor.patientId) !== String(consultation.patientId)) {
      throw new ApiError(404, 'Consultation not found');
    }
  } else if (actor.role === 'doctor') {
    if (String(consultation.doctorId) !== actor.id && !actor.permissions?.includes('consultations.view')) {
      throw new ApiError(404, 'Consultation not found');
    }
  } else if (!actor.permissions?.includes('consultations.view')) {
    throw new ApiError(403, 'Forbidden');
  }

  const effectiveSharedSections = Array.isArray(consultation.patientReportConfig?.sharedSections)
    ? consultation.patientReportConfig.sharedSections
    : DEFAULT_PATIENT_REPORT_SECTIONS;

  const [patient, visit, doctor, prescription, labOrders, radiologyRequests] = await Promise.all([
    Patient.findById(consultation.patientId),
    Visit.findById(consultation.visitId),
    User.findById(consultation.doctorId),
    Prescription.findOne({ consultationId: consultation._id }),
    LabOrder.find({ consultationId: consultation._id }),
    RadiologyRequest.find({ consultationId: consultation._id }),
  ]);

  const reqIds = radiologyRequests.map((r) => r._id);
  const radiologyReports = reqIds.length > 0 ? await RadiologyReport.find({ radiologyRequestId: { $in: reqIds } }) : [];
  const radReportMap = Object.fromEntries(radiologyReports.map((rep) => [String(rep.radiologyRequestId), rep]));

  const sections = {};

  if (effectiveSharedSections.includes('patientInfo')) {
    sections.patientInfo = {
      name: patient?.name || '',
      mrn: patient?.mrn || '',
      gender: patient?.gender || '',
      dob: patient?.dob || null,
      age: patient?.age ?? null,
      bloodGroup: patient?.bloodGroup || '',
      phone: patient?.phone || '',
      email: patient?.email || '',
      address: patient?.address || '',
    };
  }

  if (effectiveSharedSections.includes('visitInfo')) {
    sections.visitInfo = {
      visitNumber: visit?.visitNumber || '',
      type: visit?.type || '',
      departmentCode: visit?.departmentCode || '',
      consultedAt: consultation.consultedAt,
    };
  }

  if (effectiveSharedSections.includes('medicalHistory')) {
    sections.medicalHistory = {
      history: consultation.history || '',
    };
  }

  if (effectiveSharedSections.includes('chiefComplaint')) {
    sections.chiefComplaint = {
      chiefComplaint: consultation.chiefComplaint || '',
      symptoms: consultation.symptoms || '',
    };
  }

  if (effectiveSharedSections.includes('findings')) {
    sections.findings = {
      examination: consultation.examination || '',
      assessment: consultation.assessment || '',
    };
  }

  if (effectiveSharedSections.includes('diagnosis')) {
    sections.diagnosis = {
      diagnoses: (consultation.diagnoses || []).map((d) => ({
        name: d.name,
        code: d.code,
        type: d.type,
      })),
      diagnosisNotes: consultation.diagnosisNotes || '',
    };
  }

  if (effectiveSharedSections.includes('prescription')) {
    sections.prescription = {
      items: (prescription?.items || []).map((i) => ({
        name: i.name,
        genericName: i.genericName,
        strength: i.strength,
        dosage: i.dosage,
        frequency: i.frequency,
        route: i.route,
        duration: i.duration,
        quantity: i.quantity,
        unit: i.unit,
        instructions: i.instructions,
      })),
      instructions: prescription?.instructions || '',
    };
  }

  if (effectiveSharedSections.includes('labResults')) {
    sections.labResults = {
      orders: labOrders.map((o) => ({
        orderNo: o.orderNo,
        orderedAt: o.orderedAt,
        status: o.status,
        tests: (o.tests || []).map((t) => ({
          name: t.name,
          code: t.code,
          resultValue: t.resultValue,
          unit: t.unit,
          referenceRange: t.referenceRange,
          abnormalFlag: t.abnormalFlag,
          remarks: t.remarks,
        })),
      })),
    };
  }

  if (effectiveSharedSections.includes('radiology')) {
    sections.radiology = {
      requests: radiologyRequests.map((r) => {
        const rep = radReportMap[String(r._id)];
        return {
          requestNo: r.requestNo,
          studyName: r.studyName,
          modality: r.modality,
          requestedAt: r.requestedAt,
          status: r.status,
          findings: rep?.findings || null,
          impression: rep?.impression || null,
        };
      }),
    };
  }

  if (effectiveSharedSections.includes('treatmentPlan')) {
    sections.treatmentPlan = {
      treatmentPlan: consultation.treatmentPlan || '',
      advice: consultation.advice || '',
    };
  }

  if (effectiveSharedSections.includes('followUp')) {
    sections.followUp = {
      followUpRequired: consultation.followUpRequired || false,
      followUpDate: consultation.followUpDate || null,
      followUpInstructions: consultation.followUpInstructions || '',
    };
  }

  if (effectiveSharedSections.includes('doctorInfo')) {
    sections.doctorInfo = {
      name: doctor?.name || '',
      designation: doctor?.designation || '',
      department: doctor?.department || '',
    };
  }

  if (effectiveSharedSections.includes('doctorNotes')) {
    sections.doctorNotes = {
      notes: consultation.doctorNotes || '',
    };
  }

  return {
    consultationId: String(consultation._id),
    consultedAt: consultation.consultedAt,
    patientId: String(consultation.patientId),
    sharedSections: effectiveSharedSections,
    sections,
  };
};

