import { LabOrder } from '../models/LabOrder.js';
import { LabReport } from '../models/LabReport.js';
import { Visit } from '../models/Visit.js';
import { Consultation } from '../models/Consultation.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';
import { nextSequence, formatSequence } from '../utils/nextSequence.js';
import { isValidGenericStatusTransition, LOCKED_LAB_ORDER_STATUSES } from '../config/labStatus.js';

// Never log result values/remarks/clinical indication — ids and action
// metadata only. Per task brief §21/§22.

const generateOrderNo = async () => formatSequence('LAB', await nextSequence('lab-order'));
const generateAccessionNumber = async () => formatSequence('ACC', await nextSequence('lab-accession'));

const assertOwnership = (actor, order) => {
  if (actor.role === 'patient' && String(order.patientId) !== actor.patientId) {
    throw new ApiError(404, 'Lab order not found');
  }
  if (actor.role === 'doctor' && String(order.doctorId) !== actor.id) {
    throw new ApiError(404, 'Lab order not found');
  }
};

// Patients may only ever see a fully published report — never an
// in-progress or unverified one, regardless of ownership.
const assertPatientCanView = (actor, order) => {
  if (actor.role === 'patient' && order.status !== 'Report Ready') {
    throw new ApiError(404, 'Lab order not found');
  }
};

const assertDoctorExists = async (doctorId) => {
  const doctor = await User.findOne({ _id: doctorId, role: 'doctor' });
  if (!doctor) {
    throw new ApiError(400, 'Referenced doctor does not exist');
  }
};

const syncLabReports = async (order) => {
  await LabReport.deleteMany({ labOrderId: order._id });
  if (!['Result Entered', 'Verified', 'Report Ready'].includes(order.status)) return;

  const rows = order.tests
    .filter((t) => t.resultEnteredAt)
    .map((t) => ({
      labOrderId: order._id,
      orderNo: order.orderNo,
      patientId: order.patientId,
      visitId: order.visitId,
      test: t.name,
      resultValue: t.resultValue,
      unit: t.unit,
      referenceRange: t.referenceRange,
      abnormalFlag: t.abnormalFlag,
      remarks: t.remarks,
      sampleDate: order.sample?.collectedAt,
      technicianId: t.resultEnteredBy,
      verifierId: order.verifiedBy,
      status: order.status,
      verifiedAt: order.verifiedAt,
      reportReadyAt: order.reportReadyAt,
    }));

  if (rows.length > 0) await LabReport.insertMany(rows);
};

const wrapConflictError = async (fn, message) => {
  try {
    return await fn();
  } catch (err) {
    if (err.code === 11000) throw new ApiError(409, message);
    throw err;
  }
};

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export const listLabOrders = async (
  actor,
  { orderNo, patientId, doctorId, department, date, dateFrom, dateTo, status, priority, test, page = 1, limit = 20 },
) => {
  const filter = {};

  if (actor.role === 'patient') {
    filter.patientId = actor.patientId;
    filter.status = 'Report Ready';
  } else {
    if (patientId) filter.patientId = patientId;
    if (status) filter.status = status;
  }

  if (actor.role === 'doctor') {
    filter.doctorId = actor.id;
  } else if (doctorId) {
    filter.doctorId = doctorId;
  }

  if (orderNo) filter.orderNo = orderNo;
  if (department) filter.departmentCode = department;
  if (priority) filter.priority = priority;
  if (test) filter['tests.name'] = new RegExp(test.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

  if (date) {
    filter.orderedAt = { $gte: new Date(`${date}T00:00:00.000`), $lte: new Date(`${date}T23:59:59.999`) };
  } else if (dateFrom || dateTo) {
    filter.orderedAt = {};
    if (dateFrom) filter.orderedAt.$gte = new Date(`${dateFrom}T00:00:00.000`);
    if (dateTo) filter.orderedAt.$lte = new Date(`${dateTo}T23:59:59.999`);
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    LabOrder.find(filter).sort({ orderedAt: -1 }).skip(skip).limit(limit),
    LabOrder.countDocuments(filter),
  ]);

  return { items, page, limit, total };
};

export const getLabOrderById = async (actor, id) => {
  const order = await LabOrder.findById(id);
  if (!order) {
    throw new ApiError(404, 'Lab order not found');
  }
  assertOwnership(actor, order);
  assertPatientCanView(actor, order);

  auditLog('VIEW_LAB_REPORT', { actorId: actor.id, labOrderId: id, patientId: String(order.patientId) });

  return order;
};

export const getLabReportById = async (actor, id) => {
  const report = await LabReport.findById(id);
  if (!report) {
    throw new ApiError(404, 'Lab report not found');
  }
  if (actor.role === 'patient') {
    if (String(report.patientId) !== actor.patientId || report.status !== 'Report Ready') {
      throw new ApiError(404, 'Lab report not found');
    }
  }
  if (actor.role === 'doctor') {
    const order = await LabOrder.findById(report.labOrderId);
    if (!order || String(order.doctorId) !== actor.id) {
      throw new ApiError(404, 'Lab report not found');
    }
  }

  auditLog('VIEW_LAB_REPORT', { actorId: actor.id, labReportId: id, patientId: String(report.patientId) });

  return report;
};

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export const createLabOrder = async (payload, actor) => {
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

  const orderNo = await generateOrderNo();

  const order = await LabOrder.create({
    orderNo,
    patientId: visit.patientId,
    visitId: visit._id,
    consultationId: payload.consultationId,
    doctorId,
    departmentCode: payload.departmentCode,
    orderedAt: new Date(),
    tests: payload.tests,
    priority: payload.priority || 'Routine',
    clinicalIndication: payload.clinicalIndication,
    status: 'Pending',
    createdBy: actor.id,
  });

  auditLog('CREATE_LAB_ORDER', {
    actorId: actor.id,
    labOrderId: String(order._id),
    patientId: String(order.patientId),
    visitId: String(visit._id),
  });

  return order;
};

export const updateLabOrder = async (actor, id, updates) => {
  const order = await LabOrder.findById(id);
  if (!order) {
    throw new ApiError(404, 'Lab order not found');
  }
  assertOwnership(actor, order);

  if (order.status !== 'Pending') {
    throw new ApiError(409, 'Only a pending order can be edited this way');
  }

  Object.assign(order, updates);
  order.updatedBy = actor.id;
  await order.save();

  auditLog('UPDATE_LAB_ORDER', { actorId: actor.id, labOrderId: id, fields: Object.keys(updates) });

  return order;
};

const STATUS_ACTION_NAMES = {
  Testing: 'START_LAB_TESTING',
  Cancelled: 'UPDATE_LAB_ORDER',
};

export const updateLabOrderStatus = async (actor, id, nextStatus) => {
  const order = await LabOrder.findById(id);
  if (!order) {
    throw new ApiError(404, 'Lab order not found');
  }
  assertOwnership(actor, order);

  if (!isValidGenericStatusTransition(order.status, nextStatus)) {
    throw new ApiError(400, `Cannot transition lab order from "${order.status}" to "${nextStatus}"`);
  }

  order.status = nextStatus;
  order.updatedBy = actor.id;
  await order.save();

  auditLog(STATUS_ACTION_NAMES[nextStatus] || 'UPDATE_LAB_ORDER', {
    actorId: actor.id,
    labOrderId: id,
    to: nextStatus,
  });

  return order;
};

export const collectSample = async (actor, id, { sampleType, remarks }) => {
  const order = await LabOrder.findById(id);
  if (!order) {
    throw new ApiError(404, 'Lab order not found');
  }
  assertOwnership(actor, order);

  if (order.status !== 'Pending') {
    throw new ApiError(409, 'Sample can only be collected for a pending order');
  }

  const accessionNumber = await generateAccessionNumber();

  order.sample = {
    accessionNumber,
    sampleType,
    collectedAt: new Date(),
    collectedBy: actor.id,
    remarks,
  };
  order.status = 'Sample Collected';
  order.updatedBy = actor.id;

  await wrapConflictError(() => order.save(), 'Duplicate sample accession number, please retry');

  auditLog('COLLECT_LAB_SAMPLE', { actorId: actor.id, labOrderId: id, accessionNumber });

  return order;
};

export const enterResults = async (actor, id, { results }) => {
  const order = await LabOrder.findById(id);
  if (!order) {
    throw new ApiError(404, 'Lab order not found');
  }
  assertOwnership(actor, order);

  if (order.status !== 'Testing') {
    throw new ApiError(409, 'Results can only be entered while testing is in progress');
  }

  const now = new Date();
  for (const r of results) {
    const test = order.tests.find((t) => t.name.toLowerCase() === r.name.toLowerCase());
    if (!test) {
      throw new ApiError(400, `Unknown test "${r.name}" for this order`);
    }
    test.resultValue = r.resultValue;
    test.unit = r.unit;
    test.referenceRange = r.referenceRange;
    test.abnormalFlag = r.abnormalFlag;
    test.remarks = r.remarks;
    test.resultEnteredAt = now;
    test.resultEnteredBy = actor.id;
  }

  order.status = 'Result Entered';
  order.updatedBy = actor.id;
  await order.save();

  await syncLabReports(order);

  auditLog('ENTER_LAB_RESULT', { actorId: actor.id, labOrderId: id, testCount: results.length });

  return order;
};

export const verifyLabOrder = async (actor, id) => {
  const order = await LabOrder.findById(id);
  if (!order) {
    throw new ApiError(404, 'Lab order not found');
  }
  assertOwnership(actor, order);

  if (order.status !== 'Result Entered') {
    throw new ApiError(409, 'Only an order with results entered can be verified');
  }

  const missing = order.tests.filter((t) => !t.resultEnteredAt);
  if (missing.length > 0) {
    throw new ApiError(400, 'All tests must have a result entered before verification');
  }

  const now = new Date();
  order.verifiedBy = actor.id;
  order.verifiedAt = now;
  order.status = 'Report Ready';
  order.reportReadyAt = now;
  order.updatedBy = actor.id;
  await order.save();

  await syncLabReports(order);

  auditLog('VERIFY_LAB_RESULT', { actorId: actor.id, labOrderId: id });
  auditLog('MARK_LAB_REPORT_READY', { actorId: actor.id, labOrderId: id });

  return order;
};

export const reviewLabOrder = async (actor, id) => {
  // Doctor review is a distinct act from lab verification (§11) — only
  // the ordering doctor (or an admin) may record one, never lab staff.
  if (actor.role !== 'doctor' && actor.role !== 'admin') {
    throw new ApiError(403, 'Only the ordering doctor can review this report');
  }

  const order = await LabOrder.findById(id);
  if (!order) {
    throw new ApiError(404, 'Lab order not found');
  }
  assertOwnership(actor, order);

  if (order.status !== 'Report Ready') {
    throw new ApiError(409, 'Only a report-ready order can be reviewed');
  }

  order.doctorReviewedBy = actor.id;
  order.doctorReviewedAt = new Date();
  await order.save();

  auditLog('REVIEW_LAB_REPORT', { actorId: actor.id, labOrderId: id });

  return order;
};

export const correctLabOrder = async (actor, id, { reason, changes }) => {
  const order = await LabOrder.findById(id);
  if (!order) {
    throw new ApiError(404, 'Lab order not found');
  }
  assertOwnership(actor, order);

  if (!LOCKED_LAB_ORDER_STATUSES.includes(order.status)) {
    throw new ApiError(400, 'Only a verified/report-ready order can be corrected');
  }

  const previousValues = { tests: order.tests.map((t) => t.toObject()) };

  if (changes.results) {
    const now = new Date();
    for (const r of changes.results) {
      const test = order.tests.find((t) => t.name.toLowerCase() === r.name.toLowerCase());
      if (!test) {
        throw new ApiError(400, `Unknown test "${r.name}" for this order`);
      }
      test.resultValue = r.resultValue;
      test.unit = r.unit;
      test.referenceRange = r.referenceRange;
      test.abnormalFlag = r.abnormalFlag;
      test.remarks = r.remarks;
      test.resultEnteredAt = now;
      test.resultEnteredBy = actor.id;
    }
  }

  order.corrections.push({ correctedBy: actor.id, correctedAt: new Date(), reason, previousValues });
  order.updatedBy = actor.id;
  await order.save();

  await syncLabReports(order);

  auditLog('UPDATE_LAB_ORDER', { actorId: actor.id, labOrderId: id, correction: true });

  return order;
};
