import React, { useState } from 'react'
import { useActions } from '../demo/store/actions.js'
import { useToast } from './Toast.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Select, Textarea, Button } from './FormField.jsx'
import { todayISO } from '../utils/dates.js'

export default function AppointmentFormModal({ open, onClose, patient }) {
  const { state, createAppointment } = useActions()
  const { push } = useToast()
  const [form, setForm] = useState({ patientId: patient?.id || '', doctorId: '', date: todayISO(), time: '10:00', reason: '' })

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  const activePatient = patient || state.patients.find(p => p.id === form.patientId)

  function handleSubmit(e) {
    e.preventDefault()
    if (!activePatient || !form.doctorId || !form.date || !form.time) return
    const doctor = state.doctors.find(d => d.id === form.doctorId)
    createAppointment({
      patientId: activePatient.id, doctorId: form.doctorId,
      department: doctor?.department || activePatient.department,
      date: form.date, time: form.time, reason: form.reason || 'General consultation',
    })
    push('Appointment created.', 'success')
    onClose()
    setForm({ patientId: patient?.id || '', doctorId: '', date: todayISO(), time: '10:00', reason: '' })
  }

  return (
    <Modal open={open} onClose={onClose} title={patient ? `Create Appointment — ${patient.name}` : 'Create Appointment'}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {!patient && (
          <Field label="Patient" required>
            <Select required value={form.patientId} onChange={e => set('patientId', e.target.value)}>
              <option value="">Select patient…</option>
              {state.patients.map(p => <option key={p.id} value={p.id}>{p.name} — {p.id}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Doctor" required>
          <Select required value={form.doctorId} onChange={e => set('doctorId', e.target.value)}>
            <option value="">Select doctor…</option>
            {state.doctors.map(d => <option key={d.id} value={d.id}>{d.name} — {d.department}</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Date" required><Input type="date" required value={form.date} onChange={e => set('date', e.target.value)} /></Field>
          <Field label="Time" required><Input type="time" required value={form.time} onChange={e => set('time', e.target.value)} /></Field>
        </div>
        <Field label="Reason for visit"><Textarea rows={2} value={form.reason} onChange={e => set('reason', e.target.value)} placeholder="e.g. Follow-up consultation" /></Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Create Appointment</Button>
        </div>
      </form>
    </Modal>
  )
}
