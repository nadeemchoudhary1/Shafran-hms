// Radiology Requests/Reports/Files API. Step 14B only needs the
// patient-facing read path — `listRadiologyRequests` auto-scopes to
// `actor.patientId` and to status:'Completed' for a patient-role caller
// (backend enforced). The request list itself doesn't embed the report
// (findings/impression) — that requires the per-request detail call,
// which also strips an unverified report before it ever reaches a
// patient. File access always goes through a short-lived signed URL,
// never a raw/permanent link.
import { api } from './client.js'

export const listMyRadiologyRequests = async () => {
  const { data } = await api.get('/radiology/requests')
  return data // { items, page, limit, total }
}

export const getRadiologyRequest = async (id) => {
  const { data } = await api.get(`/radiology/requests/${id}`)
  return data // { request, report } — report is null unless Verified
}

export const getRadiologyFileUrl = async (fileId) => {
  const { data } = await api.get(`/radiology/files/${fileId}`)
  return data // { url, expiresAt, name, mimeType, size } — short-lived signed URL
}

// --- Step 14D — doctor/radiology-staff-facing surface ----------------------
// A doctor-role caller is auto-scoped to `doctorId: actor.id` server-side
// by listRadiologyRequests/getRadiologyRequestById. Radiology staff (role
// `radiology`) aren't scoped by doctor/patient — any radiology tech can
// pick up any pending request — but every mutation still requires the
// matching radiology.* permission and the backend's own state machine
// (radiologyStatus.js) rejects any out-of-order transition.

export const listRadiologyRequests = async ({ requestNo, patientId, doctorId, department, modality, date, dateFrom, dateTo, status, priority, page = 1, limit = 20 } = {}) => {
  const { data } = await api.get('/radiology/requests', { requestNo, patientId, doctorId, department, modality, date, dateFrom, dateTo, status, priority, page, limit })
  return data // { items, page, limit, total }
}

/**
 * Doctor-only creation. `doctorId` is never sent — the backend always
 * attributes a doctor-role caller's own requests to themselves.
 */
export const createRadiologyRequest = async (payload) => {
  const { data } = await api.post('/radiology/requests', payload)
  return data.request
}

export const updateRadiologyRequestStatus = async (id, status) => {
  const { data } = await api.patch(`/radiology/requests/${id}/status`, { status })
  return data.request
}

export const scheduleRadiologyRequest = async (id, scheduledAt) => {
  const { data } = await api.patch(`/radiology/requests/${id}/schedule`, { scheduledAt })
  return data.request
}

export const completeImaging = async (id, remarks) => {
  const { data } = await api.patch(`/radiology/requests/${id}/complete-imaging`, remarks ? { remarks } : {})
  return data.request
}

// Report entry can be called again before verification to edit a Draft
// report — the backend upserts rather than duplicating.
export const enterRadiologyReport = async (id, { findings, impression, remarks }) => {
  const { data } = await api.patch(`/radiology/requests/${id}/report`, { findings, impression, remarks })
  return data // { request, report }
}

// Requires at least one uploaded file — the backend rejects verification
// otherwise (409).
export const verifyRadiologyReport = async (id) => {
  const { data } = await api.patch(`/radiology/requests/${id}/verify`, {})
  return data // { request, report }
}

// Doctor-only acknowledgement that they reviewed a completed study.
export const reviewRadiologyRequest = async (id) => {
  const { data } = await api.patch(`/radiology/requests/${id}/review`)
  return data.request
}

/**
 * Multipart upload straight to the backend's own endpoint — never
 * Firebase directly, no client-side storage credentials of any kind.
 * `file` is a browser File/Blob from an <input type="file">.
 */
export const uploadRadiologyFile = async (id, file) => {
  const form = new FormData()
  form.append('file', file)
  const { data } = await api.post(`/radiology/requests/${id}/files`, form)
  return data.file // { _id, name, mimeType, size }
}

export const listRadiologyStudyCatalog = async ({ q, modality, isActive, page = 1, limit = 50 } = {}) => {
  const { data } = await api.get('/radiology/studies', { q, modality, isActive, page, limit })
  return data // { items, page, limit, total }
}

export const formatFileSize = (bytes) => {
  if (!bytes && bytes !== 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
