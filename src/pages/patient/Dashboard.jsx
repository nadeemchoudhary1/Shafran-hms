import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import Timeline from '../../components/Timeline.jsx'
import { Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import { todayISO, relativeFromNow, formatDate, formatDateTime } from '../../utils/dates.js'

export default function PatientDashboard() {
  const { currentUser } = useAuth()
  const { state } = useActions()
  const navigate = useNavigate()
  const [, setTick] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setTick(v => v + 1), 30000)
    return () => clearInterval(t)
  }, [])

  const patient = state.patients.find(p => p.id === currentUser.patientId)
  if (!patient) return <Layout title="My Dashboard"><p className="text-sm text-muted">No patient record linked to this account.</p></Layout>

  const today = todayISO()
  const doctor = state.doctors.find(d => d.id === patient.doctorId)
  const myAppointments = state.appointments.filter(a => a.patientId === patient.id)
  const upcoming = myAppointments
    .filter(a => a.date >= today && !['Completed', 'Cancelled', 'No-show'].includes(a.status))
    .sort((a, b) => new Date(a.scheduledAt || a.date) - new Date(b.scheduledAt || b.date))[0]

  const labReports = state.labReports.filter(r => r.patientId === patient.id && r.status === 'Verified')
  const prescriptions = state.prescriptions.filter(p => p.patientId === patient.id)
  const myTaskNotifs = state.notifications.filter(n => n.userId === currentUser.id).slice(0, 4)

  const isWaiting = upcoming && ['Arrived', 'Waiting'].includes(upcoming.status)
  const queueAhead = isWaiting
    ? myAppointments.filter(a => a.doctorId === upcoming.doctorId && a.date === upcoming.date && a.time < upcoming.time && a.status !== 'Completed').length
    : 0
  const estWait = 12 + queueAhead * 8

  const events = []
  events.push({ title: 'Registered at Shafran Hospital', at: patient.registeredAt })
  myAppointments.forEach(a => events.push({ title: `Appointment ${a.status.toLowerCase()}`, subtitle: `${formatDate(a.date)} with ${doctor?.name}`, at: a.createdAt }))
  labReports.forEach(r => events.push({ title: 'Lab report available', subtitle: r.test, at: r.verifiedAt, tone: 'success' }))
  prescriptions.forEach(p => events.push({ title: 'Prescription created', subtitle: p.medicines.map(m => m.name).join(', '), at: p.createdAt }))
  events.sort((a, b) => new Date(b.at) - new Date(a.at))

  return (
    <Layout title="My Dashboard">
      <div className="flex flex-col gap-6">
        <div className="flex justify-end">
          <Button onClick={() => navigate('/patient/book')}>+ Book New Appointment</Button>
        </div>

        <section className="bg-gradient-to-br from-brand-dark to-brand text-white rounded-2xl p-6 shadow-card">
          {upcoming ? (
            <>
              <p className="text-xs uppercase tracking-wide text-white/70 mb-1">Next Appointment</p>
              <p className="font-display text-xl font-semibold">{doctor?.name} · {upcoming.department}</p>
              <p className="text-sm text-white/80 mt-1">{formatDate(upcoming.date)} at {upcoming.time}</p>
              {isWaiting ? (
                <div className="mt-4 bg-white/10 rounded-lg px-4 py-3 inline-block">
                  <p className="font-medium">Waiting for Consultation</p>
                  <p className="text-sm text-white/80">Estimated waiting time: ~{estWait} minutes</p>
                </div>
              ) : upcoming.status === 'In Consultation' ? (
                <div className="mt-4 bg-white/10 rounded-lg px-4 py-3 inline-block font-medium">Appointment Started</div>
              ) : (
                <div className="mt-4 bg-white/10 rounded-lg px-4 py-3 inline-block">
                  <p className="text-xs text-white/70">Starts</p>
                  <p className="font-display text-lg font-semibold">{relativeFromNow(upcoming.scheduledAt || `${upcoming.date}T${upcoming.time}`)}</p>
                </div>
              )}
              <div className="mt-3"><Badge tone="neutral">{upcoming.status}</Badge></div>
            </>
          ) : (
            <p className="font-display text-lg font-semibold">No upcoming appointment scheduled.</p>
          )}
        </section>

        <div className="grid sm:grid-cols-3 gap-3">
          <MiniStat label="Lab Reports Ready" value={labReports.length} />
          <MiniStat label="Active Prescriptions" value={prescriptions.filter(p => p.status !== 'Issued').length} />
          <MiniStat label="Notifications" value={myTaskNotifs.length} />
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          <section className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <h3 className="font-display font-semibold text-ink mb-3">Hospital Updates</h3>
            {myTaskNotifs.length === 0 ? <p className="text-sm text-muted">No updates yet.</p> : (
              <ul className="flex flex-col divide-y divide-borderc">
                {myTaskNotifs.map(n => (
                  <li key={n.id} className="py-2.5 text-sm">
                    <p>{n.message}</p>
                    <p className="text-xs text-muted font-mono mt-0.5">{formatDateTime(n.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <h3 className="font-display font-semibold text-ink mb-3">Recent Activity</h3>
            <Timeline events={events.slice(0, 5)} />
          </section>
        </div>
      </div>
    </Layout>
  )
}

function MiniStat({ label, value }) {
  return (
    <div className="bg-surface border border-borderc rounded-xl p-4 shadow-card text-center">
      <p className="font-display text-2xl font-semibold text-ink">{value}</p>
      <p className="text-xs text-muted mt-0.5">{label}</p>
    </div>
  )
}
