import { todayISO } from './dates.js'
import { users } from '../demo/data/users.js'

// A "Visit" is not a stored collection — it's the natural encounter unit
// derived by walking the existing appointment → consultation → lab → Rx →
// issue chain that already exists in the shared demo state (see blueprint
// §10/§39). Keeping it derived (rather than a duplicated collection) means
// there is exactly one source of truth per domain event, which is what the
// future MERN backend will also look like (Visit/Encounter referencing the
// other collections by id, not embedding them).

export const TREATMENT_RESPONSES = ['Initial', 'Improving', 'Stable', 'Needs Review', 'No Significant Change']

// Builds the full visit list for a patient, most recent first.
export function buildVisits(state, patientId) {
  const appointments = state.appointments
    .filter(a => a.patientId === patientId)
    .sort((a, b) => new Date(a.scheduledAt || a.date) - new Date(b.scheduledAt || b.date))

  const visits = appointments.map((appointment, index) => {
    const consultation = state.consultations.find(c => c.appointmentId === appointment.id) || null
    const labOrders = consultation ? state.labOrders.filter(o => o.consultationId === consultation.id) : []
    const labReports = labOrders.map(o => state.labReports.find(r => r.labOrderId === o.id)).filter(Boolean)
    const prescriptions = consultation ? state.prescriptions.filter(p => p.consultationId === consultation.id) : []
    const medicineIssues = prescriptions.flatMap(p => state.medicineIssues.filter(i => i.prescriptionId === p.id))
    const isFinal = ['Completed', 'Cancelled', 'No-show'].includes(appointment.status)

    return {
      id: appointment.id,
      visitNumber: index + 1,
      patientId,
      date: appointment.date,
      time: appointment.time,
      department: appointment.department,
      doctorId: appointment.doctorId,
      type: appointment.visitType || (index === 0 ? 'Initial Consultation' : 'Follow-up'),
      status: appointment.status,
      isFinal,
      isCurrent: !isFinal,
      reason: appointment.reason,
      appointment, consultation, labOrders, labReports, prescriptions, medicineIssues,
      treatmentResponse: consultation?.treatmentResponse || null,
      followUpDate: consultation?.followUpDate || null,
    }
  })

  return visits.reverse() // most recent (current) visit first
}

// Level-1 overview stats for a patient — see blueprint §11.
export function visitSummary(visits) {
  if (!visits.length) {
    return {
      totalVisits: 0, firstVisit: null, lastVisit: null, nextFollowUp: null,
      activeTreatment: false, totalLabTests: 0, totalPrescriptions: 0,
      medicinesIssued: 0, latestTreatmentResponse: null,
    }
  }
  const today = todayISO()
  const lastVisit = visits[0]
  const firstVisit = visits[visits.length - 1]
  const totalLabTests = visits.reduce((sum, v) => sum + v.labOrders.length, 0)
  const totalPrescriptions = visits.reduce((sum, v) => sum + v.prescriptions.length, 0)
  const medicinesIssued = visits.reduce((sum, v) =>
    sum + v.medicineIssues.reduce((s, i) => s + i.items.reduce((s2, it) => s2 + it.quantity, 0), 0), 0)
  const nextFollowUp = visits
    .map(v => v.followUpDate)
    .filter(d => d && d >= today)
    .sort()[0] || null
  const activeTreatment = visits.some(v => v.isCurrent)
  const latestTreatmentResponse = visits.find(v => v.treatmentResponse)?.treatmentResponse || null

  return {
    totalVisits: visits.length, firstVisit: firstVisit.date, lastVisit: lastVisit.date,
    nextFollowUp, activeTreatment, totalLabTests, totalPrescriptions, medicinesIssued,
    latestTreatmentResponse,
  }
}

// Prescription rows across all visits — see blueprint §14.
export function prescriptionHistory(visits) {
  return visits.flatMap(v => v.prescriptions.map(rx => ({
    ...rx, visitNumber: v.visitNumber, visitDate: v.date, doctorId: rx.doctorId,
  }))).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

// Medicine start/stop history derived from prescriptions + issues — demo
// heuristic only, clearly not a clinical source of truth. See blueprint §15.
export function medicationHistory(visits) {
  const byMedicine = new Map()
  const sortedAsc = [...visits].reverse()
  sortedAsc.forEach(v => {
    v.prescriptions.forEach(rx => {
      rx.medicines.forEach(m => {
        const key = m.name
        const entry = byMedicine.get(key) || { name: key, startVisit: v.visitNumber, startDate: v.date, doses: [] }
        entry.doses.push({ visitNumber: v.visitNumber, date: v.date, dose: m.dose, frequency: m.frequency, status: rx.status })
        entry.lastVisit = v.visitNumber
        entry.lastDate = v.date
        entry.lastDose = m.dose
        entry.lastStatus = rx.status
        byMedicine.set(key, entry)
      })
    })
  })
  const mostRecentVisitNumber = visits[0]?.visitNumber
  return [...byMedicine.values()].map(m => ({
    ...m,
    active: m.lastVisit === mostRecentVisitNumber,
  })).sort((a, b) => b.lastVisit - a.lastVisit)
}

export function doctorName(state, id) {
  return state.doctors.find(d => d.id === id)?.name || '—'
}

export function staffName(state, id) {
  return users.find(u => u.id === id)?.name || state.doctors.find(d => d.id === id)?.name || id
}

// The full stage chain for one visit — see blueprint §12. Each stage is
// deliberately derived from existing records rather than stored separately.
export function buildVisitStages(visit, state) {
  const doctor = staffName(state, visit.doctorId)
  const stages = []

  stages.push({
    key: 'appointment', label: 'Appointment', status: 'done',
    at: visit.appointment.createdAt, department: visit.department, staff: doctor,
    detail: `${visit.reason || 'General consultation'} — scheduled ${visit.date} ${visit.time}`,
  })

  const checkedIn = ['Arrived', 'Waiting', 'In Consultation', 'Completed'].includes(visit.status)
  stages.push({
    key: 'checkin', label: 'Check-in',
    status: checkedIn ? 'done' : (visit.isFinal ? 'skipped' : 'pending'),
    at: checkedIn ? visit.appointment.scheduledAt : null, department: visit.department,
    detail: checkedIn ? 'Patient checked in at reception.' : 'Not yet checked in.',
  })

  if (visit.consultation) {
    stages.push({
      key: 'consultation', label: 'Consultation',
      status: visit.consultation.status === 'Completed' ? 'done' : 'pending',
      at: visit.consultation.updatedAt || visit.consultation.createdAt, staff: doctor, department: visit.department,
      detail: visit.consultation.chiefComplaint || '—',
    })
    stages.push({
      key: 'diagnosis', label: 'Diagnosis',
      status: visit.consultation.diagnosis ? 'done' : 'pending',
      at: visit.consultation.updatedAt || visit.consultation.createdAt, staff: doctor,
      detail: visit.consultation.diagnosis || 'No diagnosis recorded yet.',
    })
  } else {
    stages.push({ key: 'consultation', label: 'Consultation', status: 'pending', detail: 'Not started yet.' })
    stages.push({ key: 'diagnosis', label: 'Diagnosis', status: 'pending', detail: 'Pending consultation.' })
  }

  visit.labOrders.forEach(o => {
    stages.push({
      key: `lab-order-${o.id}`, label: `Lab Order — ${o.test}`,
      status: o.status === 'Pending' ? 'pending' : 'done',
      at: o.createdAt, department: 'Laboratory',
      detail: `Priority: ${o.priority} · Status: ${o.status}`,
    })
    const report = visit.labReports.find(r => r.labOrderId === o.id)
    stages.push({
      key: `lab-report-${o.id}`, label: `Lab Report — ${o.test}`,
      status: report?.status === 'Verified' ? 'done' : 'pending',
      at: report?.verifiedAt || report?.createdAt, staff: report?.verifier, department: 'Laboratory',
      detail: report ? report.result : 'Awaiting result.',
    })
  })

  stages.push({
    key: 'doctor-review', label: 'Doctor Review',
    status: visit.labReports.some(r => r.status === 'Verified') || (!visit.labOrders.length && visit.consultation?.status === 'Completed') ? 'done' : 'pending',
    at: visit.consultation?.updatedAt, staff: doctor,
    detail: 'Doctor reviewed findings and finalised the treatment plan.',
  })

  if (visit.prescriptions.length) {
    visit.prescriptions.forEach(rx => {
      stages.push({
        key: `rx-${rx.id}`, label: 'Prescription', status: 'done', at: rx.createdAt, staff: doctor,
        detail: rx.medicines.map(m => m.name).join(', '),
      })
    })
  } else {
    stages.push({ key: 'prescription', label: 'Prescription', status: 'skipped', detail: 'No prescription issued for this visit.' })
  }

  if (visit.medicineIssues.length) {
    visit.medicineIssues.forEach(iss => {
      stages.push({
        key: `issue-${iss.id}`, label: 'Pharmacy', status: 'done', at: iss.issuedAt,
        staff: staffName(state, iss.issuedBy),
        detail: iss.items.map(it => `${it.name} ×${it.quantity}`).join(', '),
      })
    })
  } else if (visit.prescriptions.length) {
    stages.push({ key: 'pharmacy', label: 'Pharmacy', status: 'pending', detail: 'Medicine not yet issued.' })
  }

  stages.push({
    key: 'followup', label: 'Follow-up',
    status: visit.followUpDate ? 'done' : 'skipped',
    at: visit.followUpDate,
    detail: visit.followUpDate ? `Follow-up scheduled for ${visit.followUpDate}.` : 'No follow-up scheduled.',
  })

  return stages
}
