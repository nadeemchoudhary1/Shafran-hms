import React, { useEffect, useState } from 'react'
import * as patientService from '../api/patientService.js'
import * as appointmentService from '../api/appointmentService.js'
import { getErrorMessage } from '../api/errors.js'
import { omitEmpty } from '../utils/object.js'
import { useToast } from './Toast.jsx'
import { Field, Input, Select, Button } from './FormField.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'
import { translateDepartment } from '../utils/enumLabels.js'

const DEPARTMENTS = ['Oncology', 'Cardiology', 'General Medicine', 'Pediatrics']

export default function RegisterPatientForm({ onDone, onUseExisting, prefill }) {
  const { push } = useToast()
  const { t } = useTranslation()
  const [form, setForm] = useState({
    name: '', dob: '', gender: 'Male', phone: '', whatsapp: '', email: '',
    nationality: '', preferredLanguage: '', address: '', emergencyContact: '',
    passportId: '', referredBy: '', departmentCode: 'General Medicine', primaryDoctorId: '',
    ...prefill,
  })
  const [doctors, setDoctors] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const [duplicateMatch, setDuplicateMatch] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})

  useEffect(() => {
    appointmentService.listDoctors().then(setDoctors).catch(() => setDoctors([]))
  }, [])

  function set(key, value) {
    setForm(f => ({ ...f, [key]: value }))
    setDuplicateMatch(null)
    setFieldErrors(fe => ({ ...fe, [key]: undefined }))
  }

  async function submit(force) {
    if (!form.name || !form.dob || !form.phone) return
    setSubmitting(true)
    try {
      const patient = await patientService.createPatient(omitEmpty(form), force)
      push('Patient registered successfully.', 'success')
      setSubmitting(false)
      onDone?.(patient)
    } catch (err) {
      setSubmitting(false)
      if (err.status === 409 && err.data?.candidate) {
        setDuplicateMatch(err.data.candidate)
      } else if (err.isValidation) {
        setFieldErrors(err.fieldErrorMap())
        push(getErrorMessage(err), 'error')
      } else {
        push(getErrorMessage(err), 'error')
      }
    }
  }

  function handleSubmit(e) {
    e.preventDefault()
    submit(false)
  }

  const doctorsInDept = doctors.filter(d => d.department === form.departmentCode)

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {duplicateMatch && (
        <div className="border border-warning/30 bg-warning-tint rounded-xl p-4">
          <p className="text-sm font-semibold text-ink mb-1">An existing patient profile may already exist.</p>
          <p className="text-sm text-muted mb-3">We found a matching record by phone or email:</p>
          <div className="bg-surface rounded-lg border border-borderc p-3 mb-3 text-sm">
            <p className="font-medium text-ink">{duplicateMatch.name} <span className="font-mono text-xs text-muted">— {duplicateMatch.mrn}</span></p>
            <p className="text-xs text-muted mt-0.5">{duplicateMatch.phone} · {duplicateMatch.email || 'no email on file'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => onUseExisting ? onUseExisting(duplicateMatch) : onDone?.()}>Use Existing Patient</Button>
            <Button type="button" variant="secondary" disabled={submitting} onClick={() => submit(true)}>Continue and Create New Profile Anyway</Button>
          </div>
        </div>
      )}
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Full Name" required hint={fieldErrors.name}><Input required value={form.name} onChange={e => set('name', e.target.value)} placeholder="Full legal name" /></Field>
        <Field label="Date of Birth" required hint={fieldErrors.dob}><Input type="date" required value={form.dob} onChange={e => set('dob', e.target.value)} /></Field>
        <Field label="Gender" required>
          <Select value={form.gender} onChange={e => set('gender', e.target.value)}>
            <option value="Male">{t('gender.Male')}</option><option value="Female">{t('gender.Female')}</option><option value="Other">{t('gender.Other')}</option>
          </Select>
        </Field>
        <Field label="Phone" required hint={fieldErrors.phone}><Input required value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="+992 ..." /></Field>
        <Field label="WhatsApp"><Input value={form.whatsapp} onChange={e => set('whatsapp', e.target.value)} placeholder="+992 ..." /></Field>
        <Field label="Email" hint={fieldErrors.email}><Input type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="name@example.com" /></Field>
        <Field label="Nationality"><Input value={form.nationality} onChange={e => set('nationality', e.target.value)} /></Field>
        <Field label="Preferred Language"><Input value={form.preferredLanguage} onChange={e => set('preferredLanguage', e.target.value)} /></Field>
        <Field label="Passport / ID"><Input value={form.passportId} onChange={e => set('passportId', e.target.value)} /></Field>
        <Field label="Referred By"><Input value={form.referredBy} onChange={e => set('referredBy', e.target.value)} placeholder="Self, clinic, doctor…" /></Field>
        <Field label="Department" required>
          <Select value={form.departmentCode} onChange={e => set('departmentCode', e.target.value)}>
            {DEPARTMENTS.map(d => <option key={d} value={d}>{translateDepartment(t, d)}</option>)}
          </Select>
        </Field>
        <Field label="Assign Doctor">
          <Select value={form.primaryDoctorId} onChange={e => set('primaryDoctorId', e.target.value)}>
            <option value="">Not assigned</option>
            {(doctorsInDept.length ? doctorsInDept : doctors).map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
          </Select>
        </Field>
      </div>
      <Field label="Address"><Input value={form.address} onChange={e => set('address', e.target.value)} placeholder="Street, city" /></Field>
      <Field label="Emergency Contact"><Input value={form.emergencyContact} onChange={e => set('emergencyContact', e.target.value)} placeholder="Name (relation) — phone" /></Field>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" disabled={submitting}>{submitting ? 'Registering…' : 'Register Patient'}</Button>
      </div>
    </form>
  )
}
