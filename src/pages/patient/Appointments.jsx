import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import EmptyState from '../../components/EmptyState.jsx'
import { Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import { todayISO, formatDate, relativeFromNow } from '../../utils/dates.js'

const CLOSED = ['Completed', 'Cancelled', 'No-show']

export default function PatientAppointments() {
  const { currentUser } = useAuth()
  const { state } = useActions()
  const navigate = useNavigate()
  const [, setTick] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setTick(v => v + 1), 30000)
    return () => clearInterval(t)
  }, [])

  const patient = state.patients.find(p => p.id === currentUser.patientId)
  if (!patient) return <Layout title="My Appointments"><p className="text-sm text-muted">No patient record linked to this account.</p></Layout>

  const today = todayISO()
  const appointments = state.appointments
    .filter(a => a.patientId === patient.id)
    .sort((a, b) => new Date(b.scheduledAt || b.date) - new Date(a.scheduledAt || a.date))

  function countdownFor(a) {
    if (a.status === 'In Consultation') return { label: 'Appointment Started', tone: 'saffron' }
    if (['Arrived', 'Waiting'].includes(a.status)) return { label: 'Waiting for Consultation · Est. ~15 min', tone: 'warning' }
    if (a.date < today || CLOSED.includes(a.status)) return null
    return { label: `Starts ${relativeFromNow(a.scheduledAt || `${a.date}T${a.time}`)}`, tone: 'brand' }
  }

  return (
    <Layout title="My Appointments">
      <div className="flex flex-col gap-4">
        <Button className="self-start" onClick={() => navigate('/patient/book')}>+ Book New Appointment</Button>

        {appointments.length === 0 ? (
          <EmptyState title="No appointments yet" description="Book your first appointment to get started." />
        ) : (
          <div className="flex flex-col gap-3">
            {appointments.map(a => {
              const doctor = state.doctors.find(d => d.id === a.doctorId)
              const countdown = countdownFor(a)
              return (
                <div key={a.id} className="bg-surface border border-borderc rounded-xl p-4 shadow-card flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-ink text-sm">{doctor?.name} · {a.department}</p>
                    <p className="text-xs text-muted mt-0.5">{formatDate(a.date)} at {a.time} — {a.reason}</p>
                    {countdown && <p className={`text-xs font-medium mt-1 ${countdown.tone === 'warning' ? 'text-warning' : countdown.tone === 'saffron' ? 'text-saffron-dark' : 'text-brand-dark'}`}>{countdown.label}</p>}
                  </div>
                  <Badge status={a.status} />
                </div>
              )
            })}
          </div>
        )}
      </div>
    </Layout>
  )
}
