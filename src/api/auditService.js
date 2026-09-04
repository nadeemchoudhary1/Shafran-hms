// Audit Log API (Step 14J). Admin-only server-side (`audit.view` is
// granted only to the admin role by default — confirmed in
// permissionCatalog.js) — the route itself is the security boundary,
// this service adds no authorization logic of its own. Read-only: there
// is no create/update/delete here by design — the frontend never writes
// an audit record, it only retrieves what the backend's own centralized
// auditService.record() already wrote (and redacted) at the moment of
// the real action.
import { api } from './client.js'

export const listAuditLogs = async ({ action, q, actorUserId, targetUserId, resourceType, resourceId, patientId, success, dateFrom, dateTo, page = 1, limit = 50 } = {}) => {
  const { data } = await api.get('/audit', { action, q, actorUserId, targetUserId, resourceType, resourceId, patientId, success, dateFrom, dateTo, page, limit })
  return data // { items, page, limit, total }
}

export const getAuditLog = async (id) => {
  const { data } = await api.get(`/audit/${id}`)
  return data.entry
}

export const getAuditSummary = async () => {
  const { data } = await api.get('/audit/summary')
  return data // { totalEvents, failedLogins24h, recentActions, topActions24h }
}
