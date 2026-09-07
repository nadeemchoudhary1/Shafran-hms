import { RadiologyRequest } from '../models/RadiologyRequest.js';
import { RadiologyReport } from '../models/RadiologyReport.js';
import { RadiologyStudyCatalog } from '../models/RadiologyStudyCatalog.js';
import { File } from '../models/File.js';
import { Visit } from '../models/Visit.js';
import { Consultation } from '../models/Consultation.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';
import { logger } from '../utils/logger.js';
import { nextSequence, formatSequence } from '../utils/nextSequence.js';
import { validateUploadedFile, generateFileId } from '../utils/fileValidation.js';
import * as storageService from './storageService.js';
import { env } from '../config/env.js';
import { isValidGenericStatusTransition, LOCKED_RADIOLOGY_STATUSES } from '../config/radiologyStatus.js';

// Never log findings/impression/remarks/report contents - ids and action
// metadata only.

const generateRequestNo = async () => formatSequence('RAD', await nextSequence('radiology-request'));

const assertOwnership = (actor, request) => {
  if (actor.role === 'patient' && String(request.patientId) !== actor.patientId) {
    throw new ApiError(404, 'Radiology request not found');
  }
  if (actor.role === 'doctor' && String(request.doctorId) !== actor.id) {
    throw new ApiError(404, 'Radiology request not found');
  }
};

// A patient may only ever see a fully completed study - never an
// in-progress or unverified one, regardless of ownership.
const assertPatientCanView = (actor, request) => {
  if (actor.role === 'patient' && request.status !== 'Completed') {
    throw new ApiError(404, 'Radiology request not found');
  }
};

const assertDoctorExists = async (doctorId) => {
  const doctor = await User.findOne({ _id: doctorId, role: 'doctor' });
  if (!doctor) {
    throw new ApiError(400, 'Referenced doctor does not exist');
  }
};

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export const listRadiologyRequests = async (
  actor,
  { requestNo, patientId, doctorId, department, modality, date, dateFrom, dateTo, status, priority, page = 1, limit = 20 },
) => {
  const filter = {};

  if (actor.role === 'patient') {
    filter.patientId = actor.patientId;
    filter.status = 'Completed';
  } else {
    if (patientId) filter.patientId = patientId;
    if (status) filter.status = status;
  }

  if (actor.role === 'doctor') {
    filter.doctorId = actor.id;
  } else if (doctorId) {
    filter.doctorId = doctorId;
  }

  if (requestNo) filter.requestNo = requestNo;
  if (department) filter.departmentCode = department;
  if (modality) filter.modality = modality;
  if (priority) filter.priority = priority;

  if (date) {
    filter.requestedAt = { $gte: new Date(`${date}T00:00:00.000`), $lte: new Date(`${date}T23:59:59.999`) };
  } else if (dateFrom || dateTo) {
    filter.requestedAt = {};
    if (dateFrom) filter.requestedAt.$gte = new Date(`${dateFrom}T00:00:00.000`);
    if (dateTo) filter.requestedAt.$lte = new Date(`${dateTo}T23:59:59.999`);
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    RadiologyRequest.find(filter).sort({ requestedAt: -1 }).skip(skip).limit(limit),
    RadiologyRequest.countDocuments(filter),
  ]);

  return { items, page, limit, total };
};

export const getRadiologyRequestById = async (actor, id) => {
  const request = await RadiologyRequest.findById(id);
  if (!request) {
    throw new ApiError(404, 'Radiology request not found');
  }
  assertOwnership(actor, request);
  assertPatientCanView(actor, request);

  let report = null;
  if (request.reportId) {
    report = await RadiologyReport.findById(request.reportId);
    // A patient must never see a draft/unverified report, even nested
    // under a request they're otherwise allowed to look at.
    if (actor.role === 'patient' && report && report.status !== 'Verified') {
      report = null;
    }
  }

  auditLog('VIEW_RADIOLOGY_REPORT', {
    actorId: actor.id,
    radiologyRequestId: id,
    patientId: String(request.patientId),
  });

  return { request, report };
};

// ---------------------------------------------------------------------------
// Mutations - request lifecycle
// ---------------------------------------------------------------------------

export const createRadiologyRequest = async (payload, actor) => {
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

  if (payload.consultationId) {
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
  }

  if (payload.studyCatalogId) {
    const study = await RadiologyStudyCatalog.findById(payload.studyCatalogId);
    if (!study || !study.isActive) {
      throw new ApiError(400, 'Referenced radiology study does not exist or is inactive');
    }
  }

  const requestNo = await generateRequestNo();

  const request = await RadiologyRequest.create({
    requestNo,
    patientId: visit.patientId,
    visitId: visit._id,
    consultationId: payload.consultationId,
    doctorId,
    departmentCode: payload.departmentCode,
    modality: payload.modality,
    studyCatalogId: payload.studyCatalogId,
    studyName: payload.studyName,
    clinicalIndication: payload.clinicalIndication,
    priority: payload.priority || 'Routine',
    requestedAt: new Date(),
    status: 'Requested',
    createdBy: actor.id,
  });

  auditLog('CREATE_RADIOLOGY_REQUEST', {
    actorId: actor.id,
    radiologyRequestId: String(request._id),
    patientId: String(request.patientId),
    visitId: String(visit._id),
  });

  return request;
};

export const updateRadiologyRequest = async (actor, id, updates) => {
  const request = await RadiologyRequest.findById(id);
  if (!request) {
    throw new ApiError(404, 'Radiology request not found');
  }
  assertOwnership(actor, request);

  if (request.status !== 'Requested') {
    throw new ApiError(409, 'Only a request that has not yet been scheduled can be edited this way');
  }

  Object.assign(request, updates);
  request.updatedBy = actor.id;
  await request.save();

  auditLog('UPDATE_RADIOLOGY_REQUEST', { actorId: actor.id, radiologyRequestId: id, fields: Object.keys(updates) });

  return request;
};

export const updateRadiologyRequestStatus = async (actor, id, nextStatus) => {
  const request = await RadiologyRequest.findById(id);
  if (!request) {
    throw new ApiError(404, 'Radiology request not found');
  }
  assertOwnership(actor, request);

  if (!isValidGenericStatusTransition(request.status, nextStatus)) {
    throw new ApiError(400, `Cannot transition radiology request from "${request.status}" to "${nextStatus}"`);
  }

  request.status = nextStatus;
  request.updatedBy = actor.id;
  await request.save();

  auditLog('UPDATE_RADIOLOGY_REQUEST', { actorId: actor.id, radiologyRequestId: id, to: nextStatus });

  return request;
};

export const scheduleRadiology = async (actor, id, { scheduledAt }) => {
  const request = await RadiologyRequest.findById(id);
  if (!request) {
    throw new ApiError(404, 'Radiology request not found');
  }
  assertOwnership(actor, request);

  if (request.status !== 'Requested') {
    throw new ApiError(409, 'Only a requested study can be scheduled');
  }

  request.scheduledAt = scheduledAt;
  request.status = 'Scheduled';
  request.updatedBy = actor.id;
  await request.save();

  auditLog('SCHEDULE_RADIOLOGY', { actorId: actor.id, radiologyRequestId: id });

  return request;
};

export const completeImaging = async (actor, id) => {
  const request = await RadiologyRequest.findById(id);
  if (!request) {
    throw new ApiError(404, 'Radiology request not found');
  }
  assertOwnership(actor, request);

  if (request.status !== 'Scheduled') {
    throw new ApiError(409, 'Only a scheduled study can be marked imaging-complete');
  }

  request.status = 'Imaging Complete';
  request.imagingCompletedAt = new Date();
  request.imagingCompletedBy = actor.id;
  request.updatedBy = actor.id;
  await request.save();

  auditLog('COMPLETE_RADIOLOGY_IMAGING', { actorId: actor.id, radiologyRequestId: id });

  return request;
};

// ---------------------------------------------------------------------------
// Report entry, verification, correction
// ---------------------------------------------------------------------------

export const enterRadiologyReport = async (actor, id, { findings, impression, remarks }) => {
  const request = await RadiologyRequest.findById(id);
  if (!request) {
    throw new ApiError(404, 'Radiology request not found');
  }
  assertOwnership(actor, request);

  if (!['Imaging Complete', 'Report Entered'].includes(request.status)) {
    throw new ApiError(409, 'A report can only be entered after imaging is complete, before verification');
  }

  let report = request.reportId ? await RadiologyReport.findById(request.reportId) : null;

  if (report) {
    if (report.status === 'Verified') {
      throw new ApiError(409, 'This report is already verified — use the correction endpoint instead');
    }
    if (findings !== undefined) report.findings = findings;
    if (impression !== undefined) report.impression = impression;
    if (remarks !== undefined) report.remarks = remarks;
    report.reportedAt = new Date();
    report.updatedBy = actor.id;
    await report.save();
  } else {
    report = await RadiologyReport.create({
      radiologyRequestId: request._id,
      patientId: request.patientId,
      visitId: request.visitId,
      studyName: request.studyName,
      // Whoever actually authored the report (holds radiology.edit —
      // typically the `radiology` role), not necessarily the ordering
      // doctor recorded on the request.
      radiologistId: actor.id,
      reportedAt: new Date(),
      findings,
      impression,
      remarks,
      status: 'Draft',
      createdBy: actor.id,
    });
    request.reportId = report._id;
  }

  if (request.status === 'Imaging Complete') {
    request.status = 'Report Entered';
  }
  request.updatedBy = actor.id;
  await request.save();

  auditLog('ENTER_RADIOLOGY_REPORT', { actorId: actor.id, radiologyRequestId: id, radiologyReportId: String(report._id) });

  return { request, report };
};

export const verifyRadiologyReport = async (actor, id) => {
  const request = await RadiologyRequest.findById(id);
  if (!request) {
    throw new ApiError(404, 'Radiology request not found');
  }
  assertOwnership(actor, request);

  // `status` is the primary workflow gate, kept as before — but it is a
  // separate write from the report's fileIds (see uploadRadiologyFile),
  // so it can drift behind the real, persisted evidence of an upload.
  // 'Report Entered' is allowed through here ONLY when the defensive
  // check below finds genuine valid files already attached; a request
  // with no report entered yet, or already Completed/Cancelled, is still
  // rejected exactly as before.
  if (!['File Uploaded', 'Report Entered'].includes(request.status)) {
    throw new ApiError(409, 'A report can only be verified once at least one file has been uploaded');
  }

  const report = await RadiologyReport.findById(request.reportId);
  if (!report) {
    throw new ApiError(409, 'No report has been entered for this request');
  }

  // Defensive check: never trust `status` alone. Count only genuinely
  // valid, still-active File records — a fileIds entry pointing at a
  // missing or soft-deleted File must not count as "uploaded".
  const validFileCount = report.fileIds.length
    ? await File.countDocuments({
      _id: { $in: report.fileIds },
      status: 'Active',
      relatedType: 'radiologyReport',
    })
    : 0;

  if (validFileCount === 0) {
    throw new ApiError(409, 'A report can only be verified once at least one file has been uploaded');
  }

  const now = new Date();
  report.status = 'Verified';
  report.verifiedBy = actor.id;
  report.verifiedAt = now;
  report.updatedBy = actor.id;
  await report.save();

  // Self-heal: bring a drifted status back in sync on the way to
  // 'Completed', so the persisted record is fully consistent going forward.
  request.status = 'Completed';
  request.updatedBy = actor.id;
  await request.save();

  auditLog('VERIFY_RADIOLOGY_REPORT', { actorId: actor.id, radiologyRequestId: id, radiologyReportId: String(report._id) });

  return { request, report };
};

export const reviewRadiologyRequest = async (actor, id) => {
  if (actor.role !== 'doctor' && actor.role !== 'admin') {
    throw new ApiError(403, 'Only the ordering doctor can review this report');
  }

  const request = await RadiologyRequest.findById(id);
  if (!request) {
    throw new ApiError(404, 'Radiology request not found');
  }
  assertOwnership(actor, request);

  if (request.status !== 'Completed') {
    throw new ApiError(409, 'Only a completed study can be reviewed');
  }

  request.doctorReviewedBy = actor.id;
  request.doctorReviewedAt = new Date();
  await request.save();

  auditLog('REVIEW_RADIOLOGY_REPORT', { actorId: actor.id, radiologyRequestId: id });

  return request;
};

export const correctRadiologyReport = async (actor, id, { reason, changes }) => {
  const request = await RadiologyRequest.findById(id);
  if (!request) {
    throw new ApiError(404, 'Radiology request not found');
  }
  assertOwnership(actor, request);

  if (!LOCKED_RADIOLOGY_STATUSES.includes(request.status)) {
    throw new ApiError(400, 'Only a verified/completed report can be corrected');
  }

  const report = await RadiologyReport.findById(request.reportId);
  if (!report) {
    throw new ApiError(404, 'Radiology report not found');
  }

  const previousValues = {};
  for (const key of Object.keys(changes)) {
    previousValues[key] = report[key];
  }

  report.corrections.push({ correctedBy: actor.id, correctedAt: new Date(), reason, previousValues });
  Object.assign(report, changes);
  report.updatedBy = actor.id;
  await report.save();

  auditLog('UPDATE_RADIOLOGY_REQUEST', { actorId: actor.id, radiologyRequestId: id, correction: true });

  return { request, report };
};

// ---------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------

export const uploadRadiologyFile = async (actor, id, file) => {
  const request = await RadiologyRequest.findById(id);
  if (!request) {
    throw new ApiError(404, 'Radiology request not found');
  }
  assertOwnership(actor, request);

  if (!['Report Entered', 'File Uploaded'].includes(request.status)) {
    throw new ApiError(409, 'Files can only be uploaded once a report has been entered, before verification');
  }

  const report = await RadiologyReport.findById(request.reportId);
  if (!report) {
    throw new ApiError(409, 'No report has been entered for this request');
  }

  const maxSizeBytes = env.radiologyFile.maxSizeMb * 1024 * 1024;
  const { sanitizedName, checksum } = validateUploadedFile(file, { maxSizeBytes });

  const fileId = generateFileId();
  // patients/{patientId}/{relatedType}/{fileId}-{sanitizedFileName} — per
  // FILE-STORAGE.md §2. No patient name, no request/report content in the
  // path — just ids the client can never guess in advance.
  const storagePath = `patients/${request.patientId}/radiologyReport/${fileId}-${sanitizedName}`;

  await storageService.uploadFile(storagePath, file.buffer, file.mimetype);

  // From here on, a real object exists in Firebase Storage — every failure
  // path below must clean it up rather than leave it orphaned and
  // unreferenced by any MongoDB record.
  let fileDoc;
  try {
    fileDoc = await File.create({
      name: sanitizedName,
      mimeType: file.mimetype,
      size: file.size,
      checksum,
      storagePath,
      uploadedBy: actor.id,
      patientId: request.patientId,
      visitId: request.visitId,
      relatedType: 'radiologyReport',
      relatedId: report._id,
    });
  } catch (err) {
    await storageService.deleteFile(storagePath).catch(() => {});
    throw err;
  }

  // Atomic $push, never a read-modify-save on the already-loaded `report`
  // — two uploads landing close together would otherwise race on the same
  // in-memory fileIds array and the second save could silently overwrite
  // the first upload's id (last-write-wins on the whole array). Matches
  // the atomic findOneAndUpdate pattern already used throughout Pharmacy/
  // Billing/Hospital Inventory/IPD for the same reason.
  const updatedReport = await RadiologyReport.findByIdAndUpdate(
    report._id,
    { $push: { fileIds: fileDoc._id }, $set: { updatedBy: actor.id } },
    { new: true },
  );
  if (!updatedReport) {
    // The report was deleted between our earlier read and this write —
    // extremely unlikely, but the file must not be left orphaned either way.
    await File.deleteOne({ _id: fileDoc._id }).catch(() => {});
    await storageService.deleteFile(storagePath).catch(() => {});
    throw new ApiError(409, 'No report has been entered for this request');
  }

  // Atomic, guarded status flip — a no-op if the request is already
  // 'File Uploaded' or was changed concurrently. Deliberately best-effort:
  // the file is already durably attached to the report at this point
  // (the $push above succeeded), so the upload is genuinely successful
  // regardless of this step's outcome. verifyRadiologyReport never trusts
  // `status` alone either (it independently re-checks the report's real
  // fileIds), so a failure here can never leave the request permanently
  // unverifiable — it's a convenience sync, not the source of truth.
  try {
    await RadiologyRequest.findOneAndUpdate(
      { _id: id, status: 'Report Entered' },
      { $set: { status: 'File Uploaded', updatedBy: actor.id } },
    );
  } catch (err) {
    logger.warn(
      { err: err.message, radiologyRequestId: id, fileId: String(fileDoc._id) },
      'Radiology request status sync after file upload failed — file is still attached; verification will self-heal this.',
    );
  }

  auditLog('UPLOAD_RADIOLOGY_FILE', {
    actorId: actor.id,
    radiologyRequestId: id,
    fileId: String(fileDoc._id),
    mimeType: file.mimetype,
    size: file.size,
  });

  return fileDoc;
};

export const getRadiologyFileUrl = async (actor, fileId) => {
  const file = await File.findById(fileId);
  if (!file || file.status !== 'Active' || file.relatedType !== 'radiologyReport') {
    throw new ApiError(404, 'File not found');
  }

  const report = await RadiologyReport.findById(file.relatedId);
  if (!report) {
    throw new ApiError(404, 'File not found');
  }
  const request = await RadiologyRequest.findById(report.radiologyRequestId);
  if (!request) {
    throw new ApiError(404, 'File not found');
  }

  assertOwnership(actor, request);
  assertPatientCanView(actor, request);

  const { url, expiresAt } = await storageService.getSignedUrl(file.storagePath);

  auditLog('VIEW_RADIOLOGY_FILE', { actorId: actor.id, fileId, radiologyRequestId: String(request._id) });

  return { url, expiresAt, name: file.name, mimeType: file.mimeType, size: file.size };
};
