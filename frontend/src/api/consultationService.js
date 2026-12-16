// Consultations API (Step 14C). A doctor-role caller is auto-scoped to
// their own consultations server-side (listConsultations/getConsultationById
// filter/404 on doctorId !== actor.id) — never pass doctorId from here.
import { api } from './client.js'

export const listConsultations = async ({ patientId, visitId, doctorId, date, status, page = 1, limit = 20 } = {}) => {
  const { data } = await api.get('/consultations', { patientId, visitId, doctorId, date, status, page, limit })
  return data // { items, page, limit, total }
}

export const getConsultation = async (id) => {
  const { data } = await api.get(`/consultations/${id}`)
  return data.consultation
}

/**
 * `doctorId` is intentionally never part of the payload here — the
 * backend always attributes a doctor-role caller's own consultations to
 * themselves regardless of what's sent (only admin may specify one).
 */
export const createConsultation = async (payload) => {
  const { data } = await api.post('/consultations', payload)
  return data.consultation
}

export const updateConsultation = async (id, updates) => {
  const { data } = await api.patch(`/consultations/${id}`, updates)
  return data.consultation
}

// Irreversible — locks the record to ordinary edits; only the dedicated
// amend endpoint may touch it afterward.
export const finalizeConsultation = async (id) => {
  const { data } = await api.patch(`/consultations/${id}/finalize`)
  return data.consultation
}

export const amendConsultation = async (id, { reason, changes }) => {
  const { data } = await api.patch(`/consultations/${id}/amend`, { reason, changes })
  return data.consultation
}

export const updatePatientReportConfig = async (id, { sharedSections }) => {
  const { data } = await api.patch(`/consultations/${id}/patient-report-config`, { sharedSections })
  return data.consultation
}

export const getPatientConsultationReport = async (id) => {
  const { data } = await api.get(`/consultations/${id}/patient-report`)
  return data.report
}

