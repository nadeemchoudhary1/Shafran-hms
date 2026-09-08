// Appointments API (Step 4). Status transitions are always requested via
// updateStatus() and enforced by the backend's own state machine — the
// frontend never decides which transitions are legal, it only offers
// whatever the backend's config/appointmentStatus.js allows and surfaces
// a rejection if the backend disagrees (§10).
import { api } from './client.js'

export const listDoctors = async () => {
  const { data } = await api.get('/appointments/doctors')
  return data.doctors // [{ _id, name, department, designation }]
}

// `populate: true` asks the backend to resolve patientId/doctorId into
// { _id, name, mrn/department } for display — opt-in on the backend so
// the default response shape (plain ids) never changes for any other
// caller. Every list-driven UI in this app wants the resolved names, so
// it defaults on here.
export const listAppointments = async ({ patientId, doctorId, department, date, dateFrom, dateTo, status, populate = true, page = 1, limit = 20 } = {}) => {
  const { data } = await api.get('/appointments', { patientId, doctorId, department, date, dateFrom, dateTo, status, populate, page, limit })
  return data // { items, page, limit, total }
}

export const getAppointment = async (id) => {
  const { data } = await api.get(`/appointments/${id}`)
  return data.appointment
}

export const createAppointment = async (payload) => {
  const { data } = await api.post('/appointments', payload)
  return data.appointment
}

export const rescheduleAppointment = async (id, updates) => {
  const { data } = await api.patch(`/appointments/${id}`, updates)
  return data.appointment
}

export const updateAppointmentStatus = async (id, status) => {
  const { data } = await api.patch(`/appointments/${id}/status`, { status })
  return data.appointment
}

/**
 * Step 14B — Patient Portal. The backend ignores/re-derives `patientId`
 * for a patient-role caller (`listAppointments` filters to
 * `actor.patientId` regardless of what's passed), so this is just
 * `listAppointments` under a name that documents that "my appointments"
 * requires no id — never pass a patientId from the frontend here.
 */
export const getMyAppointments = async (params = {}) => listAppointments(params)

/**
 * Patient self-booking. `patientId`/`bookingSource`/`status`/timestamps
 * are never sent from here — the backend derives patientId from the
 * caller's own token (`actor.patientId`) and sets bookingSource:'Self'
 * itself; the payload is only the fields the createAppointmentSchema
 * validator actually accepts (doctorId, date, time, appointmentType,
 * plus optional departmentCode/endTime/visitType/reason/notes).
 */
export const createPatientAppointment = async (payload) => createAppointment(payload)

export const cancelAppointment = async (id) => updateAppointmentStatus(id, 'Cancelled')
