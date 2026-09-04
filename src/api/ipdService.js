// IPD (Ward/Room/Bed/Admission) API (Step 14F). A doctor-role caller is
// auto-scoped to `admittingDoctorId: actor.id` server-side by
// listAdmissions/getAdmissionById — never pass doctorId from here.
// Nursing staff aren't scoped to a single doctor/patient (matches the
// real workflow — any nurse can act on any admission), but every
// mutation still requires the matching ipd.* permission and the
// backend's own state machine (ipdStatus.js) + atomic bed-claim logic
// (admissionService.js) rejects any invalid transition or conflicting
// bed claim regardless of what the frontend requests.
import { api } from './client.js'

// --- Ward / Room / Bed catalog (read-only here — creating/editing the
// catalog itself requires ipd.manage, which nursing does not hold) -------

export const listWards = async ({ isActive, wardType, page = 1, limit = 50 } = {}) => {
  const { data } = await api.get('/ipd/wards', { isActive, wardType, page, limit })
  return data // { items, page, limit, total }
}

export const listRooms = async ({ wardId, isActive, page = 1, limit = 100 } = {}) => {
  const { data } = await api.get('/ipd/rooms', { wardId, isActive, page, limit })
  return data // { items, page, limit, total }
}

export const listBeds = async ({ wardId, roomId, status, isActive, page = 1, limit = 200 } = {}) => {
  const { data } = await api.get('/ipd/beds', { wardId, roomId, status, isActive, page, limit })
  return data // { items, page, limit, total }
}

export const getBed = async (id) => {
  const { data } = await api.get(`/ipd/beds/${id}`)
  return data.bed
}

// --- Admissions ------------------------------------------------------------

export const listAdmissions = async ({ patientId, doctorId, wardId, status, dateFrom, dateTo, page = 1, limit = 20 } = {}) => {
  const { data } = await api.get('/ipd/admissions', { patientId, doctorId, wardId, status, dateFrom, dateTo, page, limit })
  return data // { items, page, limit, total }
}

export const getAdmission = async (id) => {
  const { data } = await api.get(`/ipd/admissions/${id}`)
  return data.admission
}

/**
 * Doctor-only unless `admittingDoctorId` is supplied (nursing must
 * supply it — nursing holds ipd.admit but is never itself a doctor).
 * Opens the admission at status 'Requested' with no bed yet — a bed is
 * claimed separately via assignBed(). The backend also opens a real
 * Visit(type:'IPD') for this admission itself; the frontend never
 * creates or links a Visit.
 */
export const createAdmission = async (payload) => {
  const { data } = await api.post('/ipd/admissions', payload)
  return data.admission
}

export const updateAdmission = async (id, updates) => {
  const { data } = await api.patch(`/ipd/admissions/${id}`, updates)
  return data.admission
}

export const updateAdmissionStatus = async (id, status) => {
  const { data } = await api.patch(`/ipd/admissions/${id}/status`, { status })
  return data.admission
}

export const listBedAssignments = async (admissionId) => {
  const { data } = await api.get(`/ipd/admissions/${admissionId}/bed-assignments`)
  return data.items
}

// Initial bed claim — atomic on the backend (findOneAndUpdate guarded by
// status:'Available'); a 409 means the bed was taken concurrently.
// Advances the admission Requested -> Admitted.
export const assignBed = async (admissionId, bedId) => {
  const { data } = await api.post(`/ipd/admissions/${admissionId}/bed-assignment`, { bedId })
  return data.admission
}

export const releaseBed = async (admissionId, reason) => {
  const { data } = await api.patch(`/ipd/admissions/${admissionId}/bed-assignment`, reason ? { reason } : {})
  return data.admission
}

// Claims the new bed before releasing the old one — a failed transfer
// never leaves the patient without a bed on record. Preserves full
// BedAssignment history; never overwrites it.
export const transferAdmission = async (admissionId, bedId, reason) => {
  const { data } = await api.post(`/ipd/admissions/${admissionId}/transfer`, { bedId, reason })
  return data.admission
}

// Releases the current bed and sets status 'Discharged' in one backend
// operation. Only valid from 'Active' or 'Discharge Requested'.
export const dischargeAdmission = async (admissionId, { dischargeReason, dischargeSummary }) => {
  const { data } = await api.post(`/ipd/admissions/${admissionId}/discharge`, { dischargeReason, dischargeSummary })
  return data.admission
}
