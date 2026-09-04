import * as auditService from '../services/auditService.js';
import { AUDIT_ACCESS_ACTIONS } from '../config/auditActions.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const list = async (req, res, next) => {
  try {
    const result = await auditService.listAuditLogs(req.query);
    auditService.record({ actor: req.user, action: AUDIT_ACCESS_ACTIONS.VIEW_AUDIT_LOGS, resourceType: 'audit' });
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

export const getById = async (req, res, next) => {
  try {
    const entry = await auditService.getAuditLogById(req.params.id);
    auditService.record({
      actor: req.user,
      action: AUDIT_ACCESS_ACTIONS.VIEW_AUDIT_LOG_DETAIL,
      resourceType: 'audit',
      resourceId: req.params.id,
    });
    sendSuccess(res, { data: { entry } });
  } catch (err) {
    next(err);
  }
};

export const summary = async (req, res, next) => {
  try {
    const result = await auditService.getAuditSummary();
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};
