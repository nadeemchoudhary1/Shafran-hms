import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import { Field, Select, Input, Textarea, Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import { useToast } from '../../components/Toast.jsx'
import { todayISO } from '../../utils/dates.js'

const SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30']

// Patient self-booking flow — Department → Doctor → Date → Time → Reason →
// Confirm. See blueprint §6/§7. Creates the appointment through the same
// createAppointment action reception/doctor/admin already share, so it shows
// up everywhere immediately with no separate "patient appointment" model.
export default function BookAppointment() {
  const { currentUser } = useAuth()
  const { state, createAppointment } = useActions()
  const { push } = useToast()
  const navigate = useNavigate()

  const patient = state.patients.find(p => p.id === currentUser.patientId)
  const departments = [...new Set(state.doctors.map(d => d.department))]

  const [department, setDepartment] = useState(departments[0] || '')
  const [doctorId, setDoctorId] = useState('')
  const [date, setDate] = useState(todayISO())
  const [time, setTime] = useState('')
  const [reason, setReason] = useState('')
  const [confirmed, setConfirmed] = useState(false)

  const doctorsInDept = state.doctors.filter(d => d.department === department)
  const selectedDoctor = state.doctors.find(d => d.id === doctorId)

  const takenTimes = useMemo(() => {
    if (!doctorId || !date) return []
    return state.appointments
      .filter(a => a.doctorId === doctorId && a.date === date && !['Cancelled', 'No-show'].includes(a.status))
      .map(a => a.time)
  }, [state.appointments, doctorId, date])

  const availableSlots = SLOTS.filter(s => !takenTimes.includes(s))

  if (!patient) return <Layout title="Book Appointment"><p className="text-sm text-muted">No patient record linked to this account.</p></Layout>

  function handleConfirm(e) {
    e.preventDefault()
    if (!doctorId || !date || !time) return
    createAppointment({ patientId: patient.id, doctorId, department, date, time, reason: reason || 'General consultation' })
    push('Appointment requested. Reception will confirm shortly.', 'success')
    setConfirmed(true)
  }

  if (confirmed) {
    return (
      <Layout title="Book Appointment">
        <div className="bg-surface border border-borderc rounded-xl p-6 shadow-card text-center max-w-md mx-auto">
          <p className="font-display text-lg font-semibold text-ink mb-2">Appointment Requested</p>
          <p className="text-sm text-muted mb-5">{selectedDoctor?.name} · {department}<br />{date} at {time}</p>
          <div className="flex justify-center gap-2">
            <Button onClick={() => navigate('/patient/appointments')}>View My Appointments</Button>
            <Button variant="secondary" onClick={() => { setConfirmed(false); setDoctorId(''); setTime(''); setReason('') }}>Book Another</Button>
          </div>
        </div>
      </Layout>
    )
  }

  return (
    <Layout title="Book New Appointment">
      <form onSubmit={handleConfirm} className="max-w-xl flex flex-col gap-4">
        <Field label="Department" required>
          <Select value={department} onChange={e => { setDepartment(e.target.value); setDoctorId(''); setTime('') }}>
            {departments.map(d => <option key={d}>{d}</option>)}
          </Select>
        </Field>
        <Field label="Doctor" required>
          <Select required value={doctorId} onChange={e => { setDoctorId(e.target.value); setTime('') }}>
            <option value="">Select doctor…</option>
            {doctorsInDept.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        </Field>
        <Field label="Date" required>
          <Input type="date" required min={todayISO()} value={date} onChange={e => { setDate(e.target.value); setTime('') }} />
        </Field>
        {doctorId && (
          <Field label="Available Time" required hint={!availableSlots.length ? 'No slots left on this date — try another date.' : undefined}>
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {SLOTS.map(s => {
                const taken = takenTimes.includes(s)
                return (
                  <button
                    key={s} type="button" disabled={taken} onClick={() => setTime(s)}
                    className={
                      "text-xs font-medium py-2 rounded-lg border transition-colors " +
                      (taken ? 'border-borderc text-muted/40 cursor-not-allowed line-through' :
                        time === s ? 'border-brand bg-brand text-white' : 'border-borderc text-ink hover:border-brand')
                    }
                  >
                    {s}
                  </button>
                )
              })}
            </div>
          </Field>
        )}
        <Field label="Reason for Visit">
          <Textarea rows={3} value={reason} onChange={e => setReason(e.target.value)} placeholder="Briefly describe why you'd like to see the doctor…" />
        </Field>
        <Button type="submit" disabled={!doctorId || !time} className="self-start">Confirm Appointment</Button>
      </form>
    </Layout>
  )
}
