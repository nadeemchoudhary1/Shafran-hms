import { Prescription } from '../models/Prescription.js';
import { Medicine } from '../models/Medicine.js';
import { Visit } from '../models/Visit.js';
import { Consultation } from '../models/Consultation.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';


const assertOwnership = (actor, prescription) => {
  if (actor.role === 'patient' && String(prescription.patientId) !== actor.patientId) {
    throw new ApiError(404, 'Prescription not found');
  }
  if (actor.role === 'doctor' && String(prescription.doctorId) !== actor.id) {
    throw new ApiError(404, 'Prescription not found');
  }
};

// A patient never sees a prescription still being drafted — only once the
// doctor has committed to it.
const assertPatientCanView = (actor, prescription) => {
  if (actor.role === 'patient' && prescription.status === 'Draft') {
    throw new ApiError(404, 'Prescription not found');
  }
};

const assertDoctorExists = async (doctorId) => {
  const doctor = await User.findOne({ _id: doctorId, role: 'doctor' });
  if (!doctor) {
    throw new ApiError(400, 'Referenced doctor does not exist');
  }
};

const resolveItems = async (rawItems) => {
  const medicineIds = [...new Set(rawItems.map((i) => i.medicineId))];
  const medicines = await Medicine.find({ _id: { $in: medicineIds } });
  const byId = new Map(medicines.map((m) => [String(m._id), m]));

  return rawItems.map((item) => {
    const medicine = byId.get(item.medicineId);
    if (!medicine || !medicine.isActive) {
      throw new ApiError(400, `Referenced medicine ${item.medicineId} does not exist or is inactive`);
    }
    return {
      medicineId: medicine._id,
      name: medicine.name,
      genericName: medicine.genericName,
      strength: medicine.strength,
      dosage: item.dosage,
      frequency: item.frequency,
      route: item.route,
      duration: item.duration,
      quantity: item.quantity,
      unit: item.unit || medicine.unit,
      instructions: item.instructions,
      notes: item.notes,
    };
  });
};

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export const listPrescriptions = async (actor, { patientId, visitId, doctorId, status, page = 1, limit = 20 }) => {
  const filter = {};

  if (actor.role === 'patient') {
    filter.patientId = actor.patientId;
    filter.status = { $ne: 'Draft' };
  } else {
    if (patientId) filter.patientId = patientId;
    if (status) filter.status = status;
  }

  if (actor.role === 'doctor') {
    filter.doctorId = actor.id;
  } else if (doctorId) {
    filter.doctorId = doctorId;
  }

  if (visitId) filter.visitId = visitId;

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Prescription.find(filter).sort({ prescribedAt: -1 }).skip(skip).limit(limit),
    Prescription.countDocuments(filter),
  ]);

  return { items, page, limit, total };
};

export const getPrescriptionById = async (actor, id) => {
  const prescription = await Prescription.findById(id);
  if (!prescription) {
    throw new ApiError(404, 'Prescription not found');
  }
  assertOwnership(actor, prescription);
  assertPatientCanView(actor, prescription);

  auditLog('VIEW_PRESCRIPTION', { actorId: actor.id, prescriptionId: id, patientId: String(prescription.patientId) });

  return prescription;
};

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export const createPrescription = async (payload, actor) => {
  const visit = await Visit.findById(payload.visitId);
  if (!visit) {
    throw new ApiError(404, 'Visit not found');
  }

  const doctorId = actor.role === 'doctor' ? actor.id : payload.doctorId;
  if (!doctorId) {
    throw new ApiError(400, 'doctorId is required');
  }
  await assertDoctorExists(doctorId);

  if (actor.role === 'doctor' && visit.doctorId && String(visit.doctorId) !== actor.id) {
    throw new ApiError(403, 'You are not authorized for this visit');
  }

  if (payload.patientId && String(payload.patientId) !== String(visit.patientId)) {
    throw new ApiError(400, "patientId does not match the visit's patient");
  }

  const consultation = await Consultation.findById(payload.consultationId);
  if (!consultation) {
    throw new ApiError(404, 'Consultation not found');
  }
  if (
    String(consultation.patientId) !== String(visit.patientId) ||
    String(consultation.visitId) !== String(visit._id)
  ) {
    throw new ApiError(400, "consultationId does not belong to the same patient/visit");
  }

  const items = await resolveItems(payload.items);

  const prescription = await Prescription.create({
    patientId: visit.patientId,
    visitId: visit._id,
    consultationId: consultation._id,
    doctorId,
    prescribedAt: new Date(),
    status: 'Draft',
    instructions: payload.instructions,
    notes: payload.notes,
    items,
    createdBy: actor.id,
  });

  auditLog('CREATE_PRESCRIPTION', {
    actorId: actor.id,
    prescriptionId: String(prescription._id),
    patientId: String(prescription.patientId),
    visitId: String(visit._id),
  });

  return prescription;
};

export const updatePrescription = async (actor, id, updates) => {
  const prescription = await Prescription.findById(id);
  if (!prescription) {
    throw new ApiError(404, 'Prescription not found');
  }
  assertOwnership(actor, prescription);

  if (prescription.status !== 'Draft') {
    throw new ApiError(409, 'This prescription is finalized and cannot be edited directly');
  }

  if (updates.items) {
    prescription.items = await resolveItems(updates.items);
  }
  if (updates.instructions !== undefined) prescription.instructions = updates.instructions;
  if (updates.notes !== undefined) prescription.notes = updates.notes;
  prescription.updatedBy = actor.id;
  await prescription.save();

  auditLog('UPDATE_PRESCRIPTION', { actorId: actor.id, prescriptionId: id, fields: Object.keys(updates) });

  return prescription;
};

export const finalizePrescription = async (actor, id) => {
  const prescription = await Prescription.findById(id);
  if (!prescription) {
    throw new ApiError(404, 'Prescription not found');
  }
  assertOwnership(actor, prescription);

  if (prescription.status !== 'Draft') {
    throw new ApiError(400, 'Prescription is already finalized');
  }

  prescription.status = 'Finalized';
  prescription.finalizedAt = new Date();
  prescription.finalizedBy = actor.id;
  prescription.updatedBy = actor.id;
  await prescription.save();

  auditLog('FINALIZE_PRESCRIPTION', { actorId: actor.id, prescriptionId: id, patientId: String(prescription.patientId) });

  return prescription;
};
