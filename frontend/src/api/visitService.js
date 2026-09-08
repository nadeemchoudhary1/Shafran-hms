// Visits API (Step 14C). A doctor-role caller is auto-scoped to visits
// assigned to them (or unassigned) server-side — never pass doctorId
// from here.
import { api } from './client.js'

export const listVisits = async ({ patientId, doctorId, department, date, type, status, page = 1, limit = 20 } = {}) => {
  const { data } = await api.get('/visits', { patientId, doctorId, department, date, type, status, page, limit })
  return data // { items, page, limit, total }
}

export const getVisit = async (id) => {
  const { data } = await api.get(`/visits/${id}`)
  return data.visit
}
