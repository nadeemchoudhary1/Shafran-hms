import React, { useEffect, useState } from 'react'
import * as appointmentService from '../api/appointmentService.js'
import * as patientService from '../api/patientService.js'
import { getErrorMessage } from '../api/errors.js'
import { useToast } from './Toast.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Select, Textarea, Button } from './FormField.jsx'
import { todayISO } from '../utils/dates.js'
import { useTranslation } from '../i18n/I18nContext.jsx'

const APPOINTMENT_TYPES = ['Offline', 'Online', 'Walk-in', 'Follow-up']

export default function AppointmentFormModal({ open, onClose, patient, onCreated }) {
  const { t } = useTranslation()
  const { push } = useToast()
  const [doctors, setDoctors] = useState([])
  const [patientQuery, setPatientQuery] = useState('')
  const [patientMatches, setPatientMatches] = useState([])
  const [form, setForm] = useState(initialForm(patient))
  const [submitting, setSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})

  function initialForm(p) {
    return { patientId: p?._id || '', doctorId: '', date: todayISO(), time: '10:00', appointmentType: 'Offline', reason: '' }
  }

  useEffect(() => {
    if (!open) return
    setForm(initialForm(patient))
    setFieldErrors({})
    appointmentService.listDoctors().then(setDoctors).catch(() => setDoctors([]))
  }, [open, patient])

  useEffect(() => {
    if (patient || !patientQuery.trim()) { setPatientMatches([]); return }
    let cancelled = false
    const timer = setTimeout(() => {
      patientService.searchPatients(patientQuery.trim()).then(res => { if (!cancelled) setPatientMatches(res) }).catch(() => {})
    }, 300)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [patientQuery, patient])

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  const activePatientLabel = patient ? `${patient.name} — ${patient.mrn}` : (
    patientMatches.find(p => p._id === form.patientId)
      ? `${patientMatches.find(p => p._id === form.patientId).name} — ${patientMatches.find(p => p._id === form.patientId).mrn}`
      : ''
  )

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.patientId || !form.doctorId || !form.date || !form.time) return
    setSubmitting(true)
    try {
      const appointment = await appointmentService.createAppointment({
        patientId: form.patientId,
        doctorId: form.doctorId,
        date: form.date,
        time: form.time,
        appointmentType: form.appointmentType,
        reason: form.reason || undefined,
      })
      push('Appointment created.', 'success')
      onCreated?.(appointment)
      onClose()
    } catch (err) {
      if (err.isValidation) setFieldErrors(err.fieldErrorMap())
      push(getErrorMessage(err), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={patient ? `Create Appointment — ${patient.name}` : 'Create Appointment'}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {!patient && (
          <Field label="Patient" required hint={fieldErrors.patientId}>
            <Input
              value={form.patientId ? activePatientLabel : patientQuery}
              onChange={e => { setPatientQuery(e.target.value); set('patientId', '') }}
              placeholder="Search by name, MRN or phone…"
            />
            {patientMatches.length > 0 && !form.patientId && (
              <div className="mt-1 border border-borderc rounded-lg overflow-hidden">
                {patientMatches.map(p => (
                  <button
                    type="button"
                    key={p._id}
                    onClick={() => { set('patientId', p._id); setPatientQuery('') }}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-base border-b border-borderc last:border-0"
                  >
                    {p.name} <span className="font-mono text-xs text-muted">— {p.mrn}</span>
                  </button>
                ))}
              </div>
            )}
          </Field>
        )}
        <Field label="Doctor" required hint={fieldErrors.doctorId}>
          <Select required value={form.doctorId} onChange={e => set('doctorId', e.target.value)}>
            <option value="">Select doctor…</option>
            {doctors.map(d => <option key={d._id} value={d._id}>{d.name}{d.department ? ` — ${d.department}` : ''}</option>)}
          </Select>
        </Field>
        <Field label="Appointment Type" required>
          <Select value={form.appointmentType} onChange={e => set('appointmentType', e.target.value)}>
            {APPOINTMENT_TYPES.map(t => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Date" required hint={fieldErrors.date}><Input type="date" required value={form.date} onChange={e => set('date', e.target.value)} /></Field>
          <Field label="Time" required hint={fieldErrors.time}><Input type="time" required value={form.time} onChange={e => set('time', e.target.value)} /></Field>
        </div>
        <Field label="Reason for visit"><Textarea rows={2} value={form.reason} onChange={e => set('reason', e.target.value)} placeholder="e.g. Follow-up consultation" /></Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" disabled={submitting}>{submitting ? 'Creating…' : 'Create Appointment'}</Button>
        </div>
      </form>
    </Modal>
  )
}
