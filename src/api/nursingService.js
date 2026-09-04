// Nursing (Vitals/Notes) API (Step 14F). Real field names only — the
// backend's Vitals model is temperatureC/heartRate/respiratoryRate/
// bpSystolic/bpDiastolic/spo2/weightKg/heightCm/painScore/remarks, not
// the old mock's temperature/bloodPressure(string)/pulse/
// respirationRate. Vitals are append-only (never edited/deleted);
// nursing notes use the same amend-in-place-with-history pattern as
// Consultation/LabOrder/RadiologyReport.
import { api } from './client.js'

export const listVitals = async (admissionId, { page = 1, limit = 50 } = {}) => {
  const { data } = await api.get(`/nursing/admissions/${admissionId}/vitals`, { page, limit })
  return data // { items, page, limit, total }
}

export const recordVitals = async (admissionId, payload) => {
  const { data } = await api.post(`/nursing/admissions/${admissionId}/vitals`, payload)
  return data.vitals
}

export const listNursingNotes = async (admissionId, { page = 1, limit = 50 } = {}) => {
  const { data } = await api.get(`/nursing/admissions/${admissionId}/notes`, { page, limit })
  return data // { items, page, limit, total }
}

export const createNursingNote = async (admissionId, { noteType, content }) => {
  const { data } = await api.post(`/nursing/admissions/${admissionId}/notes`, { noteType, content })
  return data.note
}

export const amendNursingNote = async (admissionId, noteId, { content, noteType, reason }) => {
  const { data } = await api.patch(`/nursing/admissions/${admissionId}/notes/${noteId}`, { content, noteType, reason })
  return data.note
}
