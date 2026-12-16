// Patients API (Step 3). MRN is always server-generated — this layer
// never constructs or guesses one (§9 of the Step 14 brief).
import { api } from './client.js'

export const listPatients = async ({ q, status, department, page = 1, limit = 20 } = {}) => {
  const { data } = await api.get('/patients', { q, status, department, page, limit })
  return data // { items, page, limit, total }
}

// Live/typeahead search — a shorter, more targeted endpoint than
// listPatients, used by the reception "search before creating" flow.
export const searchPatients = async (q, limit = 10) => {
  if (!q || !q.trim()) return []
  const { data } = await api.get('/patients/search', { q, limit })
  return data.items || data // service returns an array directly
}

export const getPatient = async (id) => {
  const { data } = await api.get(`/patients/${id}`)
  return data.patient
}

/**
 * Throws an ApiError with status 409 and `.data.candidate` set when the
 * backend detects a likely-duplicate patient (matching phone/email) —
 * the caller resubmits with `force: true` to create anyway, exactly
 * matching the existing "Use Existing Patient" / "Continue and Create
 * New Profile Anyway" UI flow.
 */
export const createPatient = async (payload, force = false) => {
  const { data } = await api.post('/patients', { ...payload, force })
  return data.patient
}

export const updatePatient = async (id, updates) => {
  const { data } = await api.patch(`/patients/${id}`, updates)
  return data.patient
}

export const getPatientVisits = async (id) => {
  const { data } = await api.get(`/patients/${id}/visits`)
  return data.visits
}

// Visits with each visit's consultation(s) nested — used by the Patient
// Portal's own visit history/follow-ups views (Step 14B). Same 404-not-403
// ownership enforcement as every other patient-scoped endpoint.
export const getPatientClinicalHistory = async (id) => {
  const { data } = await api.get(`/patients/${id}/clinical-history`)
  return data.history // [{ visit, consultations }]
}

// Patient-facing consultation report (Step 4) via GET /api/patients/consultations/:id/report.
// The backend strips any unselected sections and guarantees doctorNotes is omitted
// unless explicitly authorized. Enforces row-level patient ownership (404 on IDOR).
export const getPatientConsultationReport = async (consultationId) => {
  const { data } = await api.get(`/patients/consultations/${consultationId}/report`)
  return data.report
}

/**
 * The logged-in patient's own record (Step 14B §6). Never takes an id —
 * the backend auto-scopes `listPatients` to `actor.patientId` for a
 * patient-role caller, so this is the only safe way for the Patient
 * Portal to resolve "my profile" (never via a mock/client-supplied id).
 */
export const getMyProfile = async () => {
  const { items } = await listPatients()
  return items[0] || null
}

/**
 * PATCH against the caller's own record. The backend enforces the
 * self-editable field whitelist server-side (phone/whatsapp/email/
 * address/emergencyContact/nationality/country/preferredLanguage) — this
 * is just `updatePatient` under a name that matches how the Portal uses
 * it (id still comes from `currentUser.patientId`, supplied by the
 * caller, never guessed here).
 */
export const updateMyProfile = async (id, updates) => updatePatient(id, updates)
