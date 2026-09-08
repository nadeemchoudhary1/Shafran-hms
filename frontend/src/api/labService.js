// Lab Orders/Reports API. `listMyLabOrders` (Step 14B) is the
// patient-facing read path — the backend auto-scopes it to
// `actor.patientId` and to status:'Report Ready' for a patient-role
// caller, so no id/status is ever passed from there. The functions below
// (Step 14D) are the doctor/lab-staff-facing surface — a doctor-role
// caller is likewise auto-scoped to `doctorId: actor.id` server-side by
// `listLabOrders`/`getLabOrderById`; lab staff (role `lab`) are not
// scoped by any single doctor/patient (matches the real workflow — any
// lab tech can pick up any pending order), but every mutation still
// requires the matching lab.* permission and the backend's own status
// state-machine (see labStatus.js) rejects any out-of-order transition
// regardless of what the frontend requests.
import { api } from './client.js'

export const listMyLabOrders = async () => {
  const { data } = await api.get('/lab/orders')
  return data // { items, page, limit, total }
}

export const listLabOrders = async ({ orderNo, patientId, doctorId, department, date, dateFrom, dateTo, status, priority, test, page = 1, limit = 20 } = {}) => {
  const { data } = await api.get('/lab/orders', { orderNo, patientId, doctorId, department, date, dateFrom, dateTo, status, priority, test, page, limit })
  return data // { items, page, limit, total }
}

export const getLabOrder = async (id) => {
  const { data } = await api.get(`/lab/orders/${id}`)
  return data.order
}

/**
 * Doctor-only creation. `doctorId` is never sent — the backend always
 * attributes a doctor-role caller's own orders to themselves. `tests` is
 * an array (`[{ name, code? }]`) even for a single test, matching the
 * real Consultation-style multi-test order model.
 */
export const createLabOrder = async (payload) => {
  const { data } = await api.post('/lab/orders', payload)
  return data.order
}

export const updateLabOrderStatus = async (id, status) => {
  const { data } = await api.patch(`/lab/orders/${id}/status`, { status })
  return data.order
}

export const collectSample = async (id, { sampleType, remarks }) => {
  const { data } = await api.patch(`/lab/orders/${id}/sample`, { sampleType, remarks })
  return data.order
}

export const enterLabResults = async (id, results) => {
  const { data } = await api.patch(`/lab/orders/${id}/results`, { results })
  return data.order
}

// Jumps straight from 'Result Entered' to 'Report Ready' — the backend
// has no separate intermediate 'Verified' state in this flow.
export const verifyLabOrder = async (id, remarks) => {
  const { data } = await api.patch(`/lab/orders/${id}/verify`, remarks ? { remarks } : {})
  return data.order
}

// Doctor-only acknowledgement that they reviewed a report-ready result —
// distinct from lab verification.
export const reviewLabOrder = async (id) => {
  const { data } = await api.patch(`/lab/orders/${id}/review`)
  return data.order
}

export const listLabTestCatalog = async ({ q, category, isActive, page = 1, limit = 50 } = {}) => {
  const { data } = await api.get('/lab/tests', { q, category, isActive, page, limit })
  return data // { items, page, limit, total }
}
