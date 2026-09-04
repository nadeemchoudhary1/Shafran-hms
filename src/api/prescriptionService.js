// Pharmacy Prescriptions API. `listMyPrescriptions` (Step 14B) is the
// patient-facing read path — the backend auto-scopes it to
// `actor.patientId` and excludes Draft status for a patient-role caller,
// so no id/status is ever passed from there. The functions below (Step
// 14E) are the doctor/pharmacist-facing surface — a doctor-role caller
// is auto-scoped to `doctorId: actor.id` server-side by
// listPrescriptions/getPrescriptionById; pharmacists aren't scoped to a
// single doctor/patient (matches the real workflow — any pharmacist can
// process any finalized prescription), but every mutation still requires
// the matching pharmacy.prescriptions.* permission and the backend's own
// status state-machine (pharmacyStatus.js) rejects any invalid
// transition regardless of what the frontend requests.
import { api } from './client.js'

export const listMyPrescriptions = async () => {
  const { data } = await api.get('/pharmacy/prescriptions')
  return data // { items, page, limit, total }
}

export const listPrescriptions = async ({ patientId, visitId, doctorId, status, page = 1, limit = 20 } = {}) => {
  const { data } = await api.get('/pharmacy/prescriptions', { patientId, visitId, doctorId, status, page, limit })
  return data // { items, page, limit, total }
}

export const getPrescription = async (id) => {
  const { data } = await api.get(`/pharmacy/prescriptions/${id}`)
  return data.prescription
}

/**
 * Doctor-only creation. `doctorId` is never sent — the backend always
 * attributes a doctor-role caller's own prescriptions to themselves.
 * `visitId` and `consultationId` are both required by the backend (a
 * prescription must be tied to an active consultation, not just a
 * visit).
 */
export const createPrescription = async (payload) => {
  const { data } = await api.post('/pharmacy/prescriptions', payload)
  return data.prescription
}

// Only allowed while status is 'Draft' — the backend rejects an edit to
// a finalized prescription with a 409.
export const updatePrescription = async (id, updates) => {
  const { data } = await api.patch(`/pharmacy/prescriptions/${id}`, updates)
  return data.prescription
}

export const finalizePrescription = async (id) => {
  const { data } = await api.patch(`/pharmacy/prescriptions/${id}/finalize`)
  return data.prescription
}
