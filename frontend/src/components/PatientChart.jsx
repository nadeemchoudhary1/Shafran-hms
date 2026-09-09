import React from 'react'
import { useActions } from '../demo/store/actions.js'
import Badge from './Badge.jsx'
import Timeline from './Timeline.jsx'
import { formatDate, formatDateTime } from '../utils/dates.js'
import { useTranslation } from '../i18n/I18nContext.jsx'
import { translateGender, translateDepartment } from '../utils/enumLabels.js'

// Shared, role-aware patient chart. Each caller passes which `sections` it is
// permitted to see (see utils/permissions.js and blueprint §14/§23/§28/§34) —
// this is the single place patient data assembles from the shared demo state,
// so every role is always looking at the same underlying record.
export default function PatientChart({ patient, sections = [], extra }) {
  const { state } = useActions()
  const { t } = useTranslation()
  if (!patient) return null

  const doctor = state.doctors.find(d => d.id === patient.doctorId)
  const appointments = state.appointments.filter(a => a.patientId === patient.id)
    .sort((a, b) => new Date(b.scheduledAt || b.date) - new Date(a.scheduledAt || a.date))
  const consultations = state.consultations.filter(c => c.patientId === patient.id)
  const labOrders = state.labOrders.filter(o => o.patientId === patient.id)
  const labReports = state.labReports.filter(r => r.patientId === patient.id)
  const prescriptions = state.prescriptions.filter(p => p.patientId === patient.id)
  const medicineIssues = state.medicineIssues.filter(i => i.patientId === patient.id)
  const radiologyOrders = state.radiologyOrders.filter(o => o.patientId === patient.id)
  const radiologyReports = state.radiologyReports.filter(r => r.patientId === patient.id)

  const show = (s) => sections.includes(s)

  // Build the unified timeline from every domain event tied to this patient.
  const events = []
  events.push({ title: 'Patient registered', subtitle: `MRN ${patient.id} created`, at: patient.registeredAt })
  appointments.forEach(a => events.push({ title: `Appointment ${a.status.toLowerCase()}`, subtitle: `${a.date} · ${doctor?.name || 'Doctor'}`, at: a.createdAt }))
  consultations.forEach(c => events.push({ title: c.status === 'Completed' ? 'Consultation completed' : 'Consultation drafted', subtitle: c.diagnosis, at: c.updatedAt || c.createdAt, tone: 'success' }))
  labOrders.forEach(o => events.push({ title: `Lab test ordered: ${o.test}`, subtitle: `Priority: ${o.priority}`, at: o.createdAt }))
  labReports.forEach(r => events.push({ title: r.status === 'Verified' ? 'Lab report verified' : 'Lab result entered', subtitle: r.test, at: r.verifiedAt || r.createdAt, tone: r.status === 'Verified' ? 'success' : undefined }))
  prescriptions.forEach(p => events.push({ title: 'Prescription created', subtitle: p.medicines.map(m => m.name).join(', '), at: p.createdAt }))
  medicineIssues.forEach(i => events.push({ title: 'Medicine issued', subtitle: i.items.map(it => it.name).join(', '), at: i.issuedAt, tone: 'success' }))
  radiologyOrders.forEach(o => events.push({ title: `Radiology ordered: ${o.studyType}`, subtitle: `Priority: ${o.priority}`, at: o.createdAt }))
  radiologyReports.forEach(r => events.push({ title: r.status === 'Verified' ? 'Radiology report verified' : 'Radiology report drafted', subtitle: r.studyType, at: r.verifiedAt || r.createdAt, tone: r.status === 'Verified' ? 'success' : undefined }))
  events.sort((a, b) => new Date(a.at) - new Date(b.at))

  return (
    <div className="flex flex-col gap-6">
      {show('overview') || show('overview-basic') ? (
        <section className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 mb-1">
                <h2 className="font-display text-xl font-semibold text-ink">{patient.name}</h2>
                <Badge status={patient.status} />
              </div>
              <p className="text-sm text-muted font-mono">{patient.id}</p>
            </div>
            {extra}
          </div>
          <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-3 mt-5 text-sm">
            <Fact label="Age / Gender" value={`${patient.age} · ${translateGender(t, patient.gender)}`} />
            <Fact label="Department" value={translateDepartment(t, patient.department)} />
            <Fact label="Doctor" value={doctor?.name || '—'} />
            {show('overview') && <Fact label="Nationality" value={patient.nationality} />}
            {show('overview') && <Fact label="Language" value={patient.language} />}
            <Fact label="Phone" value={patient.phone} mono />
            {show('overview') && <Fact label="Emergency Contact" value={patient.emergencyContact} />}
            {show('overview') && <Fact label="Last Visit" value={appointments[0] ? formatDate(appointments[0].date) : '—'} />}
          </dl>
        </section>
      ) : null}

      {show('appointments') && (
        <ChartSection title="Appointment History">
          {appointments.length === 0 ? <p className="text-sm text-muted">No appointments yet.</p> : (
            <ul className="flex flex-col divide-y divide-borderc">
              {appointments.map(a => (
                <li key={a.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <span>{formatDate(a.date)} · {a.time} — {a.reason}</span>
                  <Badge status={a.status} />
                </li>
              ))}
            </ul>
          )}
        </ChartSection>
      )}

      {show('history') && (
        <ChartSection title="Consultations">
          {consultations.length === 0 ? <p className="text-sm text-muted">No consultations recorded yet.</p> : (
            <div className="flex flex-col gap-4">
              {consultations.map(c => (
                <div key={c.id} className="border border-borderc rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-muted font-mono">{formatDateTime(c.updatedAt || c.createdAt)}</span>
                    <Badge status={c.status} />
                  </div>
                  <p className="text-sm"><span className="font-medium">Complaint:</span> {c.chiefComplaint || '—'}</p>
                  <p className="text-sm mt-1"><span className="font-medium">Diagnosis:</span> {c.diagnosis || '—'}</p>
                  <p className="text-sm mt-1"><span className="font-medium">Plan:</span> {c.treatmentPlan || '—'}</p>
                </div>
              ))}
            </div>
          )}
        </ChartSection>
      )}

      {(show('labs') || show('labs-authorized') || show('labs-assigned')) && (
        <ChartSection title="Laboratory">
          {labOrders.length === 0 ? <p className="text-sm text-muted">No lab orders yet.</p> : (
            <div className="flex flex-col gap-3">
              {labOrders.map(o => {
                const report = labReports.find(r => r.labOrderId === o.id)
                if (show('labs-authorized') && (!report || report.status !== 'Verified')) return null
                return (
                  <div key={o.id} className="border border-borderc rounded-lg p-4">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-medium text-sm">{o.test}</span>
                      <Badge status={o.status} />
                    </div>
                    <p className="text-xs text-muted font-mono mb-2">Ordered {formatDate(o.createdAt)} · Priority: {o.priority}</p>
                    {report && (
                      <div className="text-sm bg-base/60 rounded-md p-3 mt-1">
                        <p><span className="font-medium">Result:</span> {report.result}</p>
                        <p className="text-xs text-muted mt-1">Reference: {report.referenceRange}</p>
                        {report.remarks && <p className="text-xs text-muted mt-1">Remarks: {report.remarks}</p>}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </ChartSection>
      )}

      {(show('radiology') || show('radiology-authorized')) && (
        <ChartSection title="Radiology">
          {radiologyOrders.length === 0 ? <p className="text-sm text-muted">No radiology studies yet.</p> : (
            <div className="flex flex-col gap-3">
              {radiologyOrders.map(o => {
                const report = radiologyReports.find(r => r.radiologyOrderId === o.id)
                if (show('radiology-authorized') && (!report || report.status !== 'Verified')) return null
                return (
                  <div key={o.id} className="border border-borderc rounded-lg p-4">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-medium text-sm">{o.studyType}{o.bodyPart ? ` — ${o.bodyPart}` : ''}</span>
                      <Badge status={o.status} />
                    </div>
                    <p className="text-xs text-muted font-mono mb-2">Ordered {formatDate(o.createdAt)} · Priority: {o.priority}</p>
                    {report && (
                      <div className="text-sm bg-base/60 rounded-md p-3 mt-1">
                        <p><span className="font-medium">Findings:</span> {report.findings}</p>
                        <p className="text-xs text-muted mt-1">Impression: {report.impression}</p>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </ChartSection>
      )}

      {(show('prescriptions') || show('prescriptions-authorized') || show('prescriptions-assigned')) && (
        <ChartSection title="Prescriptions">
          {prescriptions.length === 0 ? <p className="text-sm text-muted">No prescriptions yet.</p> : (
            <div className="flex flex-col gap-3">
              {prescriptions.map(rx => (
                <div key={rx.id} className="border border-borderc rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-muted font-mono">{formatDate(rx.createdAt)}</span>
                    <Badge status={rx.status} />
                  </div>
                  <ul className="text-sm flex flex-col gap-1">
                    {rx.medicines.map(m => (
                      <li key={m.id}>{m.name} — {m.dose}, {m.frequency}, {m.duration} ({m.quantity} units)</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </ChartSection>
      )}

      {(show('pharmacy') || show('pharmacy-authorized')) && medicineIssues.length > 0 && (
        <ChartSection title="Medicine Issued">
          <ul className="flex flex-col divide-y divide-borderc">
            {medicineIssues.map(i => (
              <li key={i.id} className="py-2.5 text-sm">
                <span className="font-mono text-xs text-muted">{formatDateTime(i.issuedAt)}</span> — {i.items.map(it => `${it.name} ×${it.quantity}`).join(', ')}
              </li>
            ))}
          </ul>
        </ChartSection>
      )}

      {(show('timeline') || show('timeline-basic')) && (
        <ChartSection title="Patient Timeline">
          <Timeline events={show('timeline-basic') ? events.filter(e => !e.title.toLowerCase().includes('consultation') && !e.title.toLowerCase().includes('prescription')) : events} />
        </ChartSection>
      )}
    </div>
  )
}

function Fact({ label, value, mono }) {
  return (
    <div>
      <dt className="text-xs text-muted uppercase tracking-wide mb-0.5">{label}</dt>
      <dd className={`text-ink ${mono ? 'font-mono text-xs' : ''}`}>{value || '—'}</dd>
    </div>
  )
}

function ChartSection({ title, children }) {
  return (
    <section className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
      <h3 className="font-display text-base font-semibold text-ink mb-3">{title}</h3>
      {children}
    </section>
  )
}
