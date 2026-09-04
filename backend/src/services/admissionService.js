import { Admission } from '../models/Admission.js';
import { BedAssignment } from '../models/BedAssignment.js';
import { Bed } from '../models/Bed.js';
import { Room } from '../models/Room.js';
import { Ward } from '../models/Ward.js';
import { Patient } from '../models/Patient.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';
import { nextSequence, formatSequence } from '../utils/nextSequence.js';
import { createVisitForAdmission } from './visitService.js';
import {
  isValidGenericStatusTransition,
  DISCHARGEABLE_STATUSES,
} from '../config/ipdStatus.js';


const assertCanAccessAdmission = (actor, admission) => {
  if (actor.role === 'patient' && String(admission.patientId) !== actor.patientId) {
    throw new ApiError(404, 'Admission not found');
  }
  if (actor.role === 'doctor' && String(admission.admittingDoctorId) !== actor.id) {
    throw new ApiError(404, 'Admission not found');
  }
};

const assertDoctorExists = async (doctorId) => {
  const doctor = await User.findOne({ _id: doctorId, role: 'doctor' });
  if (!doctor) {
    throw new ApiError(400, 'Referenced doctor does not exist');
  }
  return doctor;
};

const assertPatientExists = async (patientId) => {
  const patient = await Patient.findById(patientId);
  if (!patient) {
    throw new ApiError(400, 'Referenced patient does not exist');
  }
  return patient;
};

/**
 * Atomically claims `bed` for `admission`, creates the BedAssignment
 * history row, and updates the admission's denormalized "current bed"
 * fields. Throws 409 if the bed was taken concurrently (or is not in a
 * claimable state). Never leaves a bed marked Occupied without a
 * corresponding Active BedAssignment, or vice versa.
 */
const claimBed = async (admission, bed, actor) => {
  const claimed = await Bed.findOneAndUpdate(
    { _id: bed._id, status: 'Available', isActive: true },
    { $set: { status: 'Occupied', currentAdmissionId: admission._id, updatedBy: actor.id } },
    { new: true },
  );
  if (!claimed) {
    throw new ApiError(409, 'Bed is no longer available');
  }

  let assignment;
  try {
    assignment = await BedAssignment.create({
      admissionId: admission._id,
      patientId: admission.patientId,
      wardId: claimed.wardId,
      roomId: claimed.roomId,
      bedId: claimed._id,
      status: 'Active',
      assignedAt: new Date(),
      assignedBy: actor.id,
    });
  } catch (err) {
    // Compensate: release the bed we just claimed since the assignment
    // row could not be created (e.g. this admission somehow already has
    // an Active assignment — the partial unique index rejected us).
    await Bed.findByIdAndUpdate(claimed._id, { $set: { status: 'Available', currentAdmissionId: null } });
    if (err.code === 11000) {
      throw new ApiError(409, 'Admission already has an active bed assignment');
    }
    throw err;
  }

  admission.currentBedAssignmentId = assignment._id;
  admission.currentWardId = claimed.wardId;
  admission.currentRoomId = claimed.roomId;
  admission.currentBedId = claimed._id;
  return assignment;
};

/**
 * Releases an admission's currently Active bed assignment (if any):
 * frees the bed, closes out the BedAssignment row, clears the
 * admission's denormalized "current bed" fields. Idempotent no-op when
 * there is nothing currently assigned.
 */
const releaseBed = async (admission, reason, actor) => {
  if (!admission.currentBedAssignmentId) return;

  await BedAssignment.findByIdAndUpdate(admission.currentBedAssignmentId, {
    $set: { status: 'Released', releasedAt: new Date(), releasedBy: actor.id, releaseReason: reason },
  });
  await Bed.findByIdAndUpdate(admission.currentBedId, {
    $set: { status: 'Available', currentAdmissionId: null, updatedBy: actor.id },
  });

  admission.currentBedAssignmentId = null;
  admission.currentWardId = null;
  admission.currentRoomId = null;
  admission.currentBedId = null;
};

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export const listAdmissions = async (
  actor,
  { patientId, doctorId, wardId, status, dateFrom, dateTo, page = 1, limit = 20 },
) => {
  const filter = {};

  if (actor.role === 'patient') {
    filter.patientId = actor.patientId;
  } else if (patientId) {
    filter.patientId = patientId;
  }

  if (actor.role === 'doctor') {
    filter.admittingDoctorId = actor.id;
  } else if (doctorId) {
    filter.admittingDoctorId = doctorId;
  }

  if (wardId) filter.currentWardId = wardId;
  if (status) filter.status = status;
  if (dateFrom || dateTo) {
    filter.admissionDateTime = {};
    if (dateFrom) filter.admissionDateTime.$gte = new Date(`${dateFrom}T00:00:00.000Z`);
    if (dateTo) filter.admissionDateTime.$lte = new Date(`${dateTo}T23:59:59.999Z`);
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Admission.find(filter).sort({ admissionDateTime: -1 }).skip(skip).limit(limit),
    Admission.countDocuments(filter),
  ]);
  return { items, page, limit, total };
};

export const getAdmissionById = async (actor, id) => {
  const admission = await Admission.findById(id);
  if (!admission) throw new ApiError(404, 'Admission not found');
  assertCanAccessAdmission(actor, admission);
  return admission;
};

export const listBedAssignmentsForAdmission = async (actor, admissionId) => {
  const admission = await getAdmissionById(actor, admissionId);
  return BedAssignment.find({ admissionId: admission._id }).sort({ assignedAt: -1 });
};

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export const createAdmission = async (payload, actor) => {
  await assertPatientExists(payload.patientId);
  const admittingDoctorId = actor.role === 'doctor' ? actor.id : payload.admittingDoctorId;
  if (!admittingDoctorId) {
    throw new ApiError(400, 'admittingDoctorId is required');
  }
  await assertDoctorExists(admittingDoctorId);

  const visit = await createVisitForAdmission(payload.patientId, admittingDoctorId, payload.departmentCode, actor);

  const seq = await nextSequence('admission-no');
  const admissionNo = formatSequence('ADM', seq);

  const admission = await Admission.create({
    admissionNo,
    patientId: payload.patientId,
    visitId: visit._id,
    admittingDoctorId,
    admissionType: payload.admissionType,
    departmentCode: payload.departmentCode,
    reason: payload.reason,
    diagnosis: payload.diagnosis,
    admissionDateTime: new Date(),
    status: 'Requested',
    createdBy: actor.id,
  });

  auditLog('CREATE_ADMISSION', {
    actorId: actor.id,
    admissionId: String(admission._id),
    patientId: String(payload.patientId),
    visitId: String(visit._id),
  });

  return admission;
};

export const updateAdmission = async (actor, id, updates) => {
  const admission = await Admission.findById(id);
  if (!admission) throw new ApiError(404, 'Admission not found');
  if (['Discharged', 'Cancelled'].includes(admission.status)) {
    throw new ApiError(409, 'Cannot edit a discharged or cancelled admission');
  }
  if (updates.admittingDoctorId) {
    await assertDoctorExists(updates.admittingDoctorId);
  }
  Object.assign(admission, updates, { updatedBy: actor.id });
  await admission.save();
  auditLog('UPDATE_ADMISSION', { actorId: actor.id, admissionId: id, fields: Object.keys(updates) });
  return admission;
};

export const updateAdmissionStatus = async (actor, id, nextStatus) => {
  const admission = await Admission.findById(id);
  if (!admission) throw new ApiError(404, 'Admission not found');

  if (!isValidGenericStatusTransition(admission.status, nextStatus)) {
    throw new ApiError(409, `Cannot transition admission from ${admission.status} to ${nextStatus}`);
  }

  const updated = await Admission.findOneAndUpdate(
    { _id: id, status: admission.status },
    { $set: { status: nextStatus, updatedBy: actor.id } },
    { new: true },
  );
  if (!updated) {
    throw new ApiError(409, 'Admission status changed concurrently — reload and retry');
  }

  auditLog('UPDATE_ADMISSION_STATUS', { actorId: actor.id, admissionId: id, from: admission.status, to: nextStatus });
  return updated;
};

/**
 * Initial bed claim for an admission. Only valid while the admission has
 * no currently Active bed assignment. Advances status Requested ->
 * Admitted the first time a bed is successfully claimed (an admission
 * only truly becomes "Admitted" once a bed exists for the patient).
 */
export const assignBed = async (actor, admissionId, bedId) => {
  const admission = await Admission.findById(admissionId);
  if (!admission) throw new ApiError(404, 'Admission not found');
  if (!['Requested', 'Admitted'].includes(admission.status)) {
    throw new ApiError(409, `Cannot assign a bed while admission status is ${admission.status}`);
  }
  if (admission.currentBedAssignmentId) {
    throw new ApiError(409, 'Admission already has a bed assigned — use transfer to move it');
  }

  const bed = await Bed.findById(bedId);
  if (!bed) throw new ApiError(400, 'Referenced bed does not exist');

  await claimBed(admission, bed, actor);
  if (admission.status === 'Requested') {
    admission.status = 'Admitted';
  }
  admission.updatedBy = actor.id;
  await admission.save();

  auditLog('ASSIGN_BED', { actorId: actor.id, admissionId, bedId: String(bed._id) });
  return admission;
};

/** Releases the current bed assignment without transferring or discharging — a correction path. */
export const releaseCurrentBed = async (actor, admissionId, reason) => {
  const admission = await Admission.findById(admissionId);
  if (!admission) throw new ApiError(404, 'Admission not found');
  if (!admission.currentBedAssignmentId) {
    throw new ApiError(400, 'Admission has no active bed assignment to release');
  }

  await releaseBed(admission, reason || 'Manually released', actor);
  admission.updatedBy = actor.id;
  await admission.save();

  auditLog('RELEASE_BED', { actorId: actor.id, admissionId });
  return admission;
};

/**
 * Moves an admission from its current bed to a different one. Claims the
 * new bed first (safe/atomic); only releases the old bed once the new
 * claim has succeeded, so a failed transfer never leaves the patient
 * without a bed on record.
 */
export const transferAdmission = async (actor, admissionId, targetBedId, reason) => {
  const admission = await Admission.findById(admissionId);
  if (!admission) throw new ApiError(404, 'Admission not found');
  if (!admission.currentBedAssignmentId) {
    throw new ApiError(400, 'Admission has no active bed to transfer from');
  }
  if (String(admission.currentBedId) === String(targetBedId)) {
    throw new ApiError(400, 'Target bed is the same as the current bed');
  }

  const targetBed = await Bed.findById(targetBedId);
  if (!targetBed) throw new ApiError(400, 'Referenced bed does not exist');

  const previousAssignmentId = admission.currentBedAssignmentId;
  const previousBedId = admission.currentBedId;

  const newClaim = await Bed.findOneAndUpdate(
    { _id: targetBed._id, status: 'Available', isActive: true },
    { $set: { status: 'Occupied', currentAdmissionId: admission._id } },
    { new: true },
  );
  if (!newClaim) {
    throw new ApiError(409, 'Target bed is no longer available');
  }

  // Close out the old assignment and open the new one. If anything below
  // fails after the new bed was claimed, roll the claim back so the bed
  // isn't left stuck as Occupied with no owning assignment.
  try {
    await BedAssignment.findByIdAndUpdate(previousAssignmentId, {
      $set: { status: 'Released', releasedAt: new Date(), releasedBy: actor.id, releaseReason: reason || 'Transferred' },
    });
    await Bed.findByIdAndUpdate(previousBedId, { $set: { status: 'Available', currentAdmissionId: null } });

    const newAssignment = await BedAssignment.create({
      admissionId: admission._id,
      patientId: admission.patientId,
      wardId: newClaim.wardId,
      roomId: newClaim.roomId,
      bedId: newClaim._id,
      status: 'Active',
      assignedAt: new Date(),
      assignedBy: actor.id,
    });

    admission.currentBedAssignmentId = newAssignment._id;
    admission.currentWardId = newClaim.wardId;
    admission.currentRoomId = newClaim.roomId;
    admission.currentBedId = newClaim._id;
    admission.updatedBy = actor.id;
    await admission.save();
  } catch (err) {
    await Bed.findByIdAndUpdate(newClaim._id, { $set: { status: 'Available', currentAdmissionId: null } });
    throw err;
  }

  auditLog('TRANSFER_ADMISSION', {
    actorId: actor.id,
    admissionId,
    fromBedId: String(previousBedId),
    toBedId: String(targetBed._id),
  });
  return admission;
};

export const dischargeAdmission = async (actor, admissionId, { dischargeReason, dischargeSummary }) => {
  const admission = await Admission.findById(admissionId);
  if (!admission) throw new ApiError(404, 'Admission not found');
  if (!DISCHARGEABLE_STATUSES.includes(admission.status)) {
    throw new ApiError(409, `Cannot discharge an admission with status ${admission.status}`);
  }

  await releaseBed(admission, 'Discharged', actor);

  admission.status = 'Discharged';
  admission.dischargeDateTime = new Date();
  admission.dischargeReason = dischargeReason;
  admission.dischargeSummary = dischargeSummary;
  admission.dischargedBy = actor.id;
  admission.updatedBy = actor.id;
  await admission.save();

  auditLog('DISCHARGE_ADMISSION', { actorId: actor.id, admissionId });
  return admission;
};
