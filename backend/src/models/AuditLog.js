import mongoose from 'mongoose';

// Historical record — no update/delete API exists anywhere for this
// collection (§5). `metadata`/`previousState`/`newState` always pass
// through auditService's redaction before being written here, so this
// schema doesn't need to re-enforce that itself; `Mixed` is deliberate
// (every module's audit metadata shape is different) but every write
// path is centralized through auditService.record(), never a direct
// `AuditLog.create()` from a controller/service.
const auditLogSchema = new mongoose.Schema(
  {
    actorUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    actorRole: { type: String },

    action: { type: String, required: true, trim: true, index: true },
    resourceType: { type: String, trim: true, index: true },
    resourceId: { type: mongoose.Schema.Types.ObjectId, index: true },

    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', index: true },
    visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit' },
    targetUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },

    timestamp: { type: Date, required: true, default: Date.now, index: true },
    ipAddress: { type: String },
    userAgent: { type: String, maxlength: 300 },
    requestId: { type: String },

    metadata: { type: mongoose.Schema.Types.Mixed },
    previousState: { type: mongoose.Schema.Types.Mixed },
    newState: { type: mongoose.Schema.Types.Mixed },

    success: { type: Boolean, required: true, default: true, index: true },
    failureReason: { type: String, maxlength: 500 },
  },
  { timestamps: false },
);

auditLogSchema.index({ actorUserId: 1, timestamp: -1 });
auditLogSchema.index({ resourceType: 1, resourceId: 1, timestamp: -1 });
auditLogSchema.index({ action: 1, timestamp: -1 });

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
