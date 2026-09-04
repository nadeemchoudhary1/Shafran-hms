import mongoose from 'mongoose';
import { AuditLog } from '../models/AuditLog.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { getRequestContext } from '../utils/requestContext.js';
import { REDACTED_METADATA_KEYS } from '../config/auditActions.js';

const REDACTED_PLACEHOLDER = '[redacted]';
const MAX_DEPTH = 4;

// Whitelist/redaction approach (§2): strips any key that looks like a
// secret at any nesting level, regardless of which module's metadata
// shape is being logged. Applied to metadata/previousState/newState on
// every write — a caller can never accidentally leak a password/token/
// PIN/card number into an audit record, even if it's buried in a nested
// object it passed as `meta`.
const redact = (value, depth = 0) => {
  if (value === null || value === undefined) return value;
  if (depth >= MAX_DEPTH) return '[truncated]';

  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => redact(item, depth + 1));
  }

  if (value instanceof Date || value instanceof mongoose.Types.ObjectId) {
    return value;
  }

  if (typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      if (REDACTED_METADATA_KEYS.has(key.toLowerCase())) {
        out[key] = REDACTED_PLACEHOLDER;
      } else {
        out[key] = redact(val, depth + 1);
      }
    }
    return out;
  }

  // Plain string/number/boolean — but also catch an obvious bearer-token
  // shaped string that ended up as a bare value rather than under a
  // recognizable key.
  if (typeof value === 'string' && /^(Bearer\s+)?[A-Za-z0-9-_]{20,}\.[A-Za-z0-9-_]{10,}\.[A-Za-z0-9-_]{10,}$/.test(value)) {
    return REDACTED_PLACEHOLDER;
  }

  return value;
};

const toObjectId = (id) => {
  if (!id) return undefined;
  try {
    return new mongoose.Types.ObjectId(String(id));
  } catch {
    return undefined;
  }
};

/**
 * The one true write path (§4). Never throws — a failure to persist an
 * audit record must never break the business operation it's describing;
 * errors are logged via pino instead. `actor` is either a full
 * `req.user`-shaped object or a plain `{ id, role }`.
 */
export const record = async ({
  actor,
  action,
  resourceType,
  resourceId,
  patientId,
  visitId,
  targetUserId,
  metadata,
  previousState,
  newState,
  success = true,
  failureReason,
}) => {
  try {
    const ctx = getRequestContext();
    await AuditLog.create({
      actorUserId: toObjectId(actor?.id),
      actorRole: actor?.role,
      action,
      resourceType,
      resourceId: toObjectId(resourceId),
      patientId: toObjectId(patientId),
      visitId: toObjectId(visitId),
      targetUserId: toObjectId(targetUserId),
      timestamp: new Date(),
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent ? String(ctx.userAgent).slice(0, 300) : undefined,
      requestId: ctx.requestId ? String(ctx.requestId) : undefined,
      metadata: metadata ? redact(metadata) : undefined,
      previousState: previousState ? redact(previousState) : undefined,
      newState: newState ? redact(newState) : undefined,
      success,
      failureReason,
    });
  } catch (err) {
    logger.error({ err: err.message, action }, 'AUDIT_PERSIST_FAILED');
  }
};

// Best-effort extraction of well-known id-shaped keys out of the loose
// `meta` object every existing module's local `auditLog(action, meta)`
// helper already passes — e.g. `{ actorId, billId, patientId }` — so
// those id values land in AuditLog's indexed columns (resourceId/
// patientId/targetUserId) instead of only inside the opaque `metadata`
// blob, without requiring every one of those ~90 existing call sites to
// be rewritten to the structured `record()` shape.
const RESOURCE_ID_KEYS = [
  'itemId', 'billId', 'paymentId', 'admissionId', 'noteId', 'vitalsId',
  'orderId', 'requestId', 'reportId', 'prescriptionId', 'issueId',
  'batchId', 'medicineId', 'consultationId', 'appointmentId', 'visitId',
  'taskId', 'serviceId', 'wardId', 'roomId', 'bedId', 'notificationId',
];

/**
 * Compatibility shim matching every existing service's
 * `const auditLog = (action, meta) => logger.info(meta, action);`
 * call-site signature exactly — a mechanical drop-in replacement (see
 * utils/auditLog.js) requiring no changes to ~90 existing call sites
 * across 16 files, while still persisting every one of those calls
 * through the same redaction/enrichment path as `record()`.
 */
export const logCompat = (action, meta = {}) => {
  logger.info(meta, action);

  const { actorId, patientId, targetUserId, visitId, ...rest } = meta;
  const resourceId = RESOURCE_ID_KEYS.map((k) => meta[k]).find(Boolean);

  // Fire-and-forget: the caller's business operation has already
  // completed by the time this runs (every existing call site invokes
  // auditLog() after its mutation succeeds) — never await/block on this.
  record({
    actor: { id: actorId, role: meta.actorRole },
    action,
    resourceType: guessResourceType(action),
    resourceId,
    patientId,
    visitId,
    targetUserId,
    metadata: rest,
  }).catch(() => {});
};

const guessResourceType = (action) => {
  const withoutVerb = action.replace(/^(CREATE|UPDATE|DELETE|CANCEL|ASSIGN|REASSIGN|START|COMPLETE|VERIFY|FINALIZE|AMEND|ADD|ADJUST|TRANSFER|RETIRE|DISCHARGE|ISSUE|REFUND|RECORD|ENTER|DISPENSE|UPLOAD|MARK|RUN|CHECK_IN)_/, '');
  return withoutVerb || undefined;
};

// ---------------------------------------------------------------------------
// Queries — admin-only at the route layer (requirePermission('audit.view')).
// ---------------------------------------------------------------------------

export const listAuditLogs = async ({
  action,
  actorUserId,
  targetUserId,
  resourceType,
  resourceId,
  patientId,
  success,
  q,
  dateFrom,
  dateTo,
  page = 1,
  limit = 50,
}) => {
  const filter = {};
  if (action) filter.action = action;
  if (actorUserId) filter.actorUserId = actorUserId;
  if (targetUserId) filter.targetUserId = targetUserId;
  if (resourceType) filter.resourceType = resourceType;
  if (resourceId) filter.resourceId = resourceId;
  if (patientId) filter.patientId = patientId;
  if (success !== undefined) filter.success = success;
  if (q) {
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.action = { $regex: escaped, $options: 'i' };
  }
  if (dateFrom || dateTo) {
    filter.timestamp = {};
    if (dateFrom) filter.timestamp.$gte = new Date(`${dateFrom}T00:00:00.000Z`);
    if (dateTo) filter.timestamp.$lte = new Date(`${dateTo}T23:59:59.999Z`);
  }

  const cappedLimit = Math.min(limit, 100);
  const skip = (page - 1) * cappedLimit;
  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ timestamp: -1 }).skip(skip).limit(cappedLimit),
    AuditLog.countDocuments(filter),
  ]);
  return { items, page, limit: cappedLimit, total };
};

export const getAuditLogById = async (id) => {
  const entry = await AuditLog.findById(id);
  if (!entry) throw new ApiError(404, 'Audit log entry not found');
  return entry;
};

export const getAuditSummary = async () => {
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [totalEvents, failedLogins24h, recentActions, byAction24h] = await Promise.all([
    AuditLog.countDocuments({}),
    AuditLog.countDocuments({ action: 'AUTH_LOGIN_FAILED', timestamp: { $gte: since24h } }),
    AuditLog.find({}).sort({ timestamp: -1 }).limit(20),
    AuditLog.aggregate([
      { $match: { timestamp: { $gte: since24h } } },
      { $group: { _id: '$action', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
  ]);

  return { totalEvents, failedLogins24h, recentActions, topActions24h: byAction24h };
};
