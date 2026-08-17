import React, { useState } from 'react'
import { useActions } from '../demo/store/actions.js'
import { useToast } from './Toast.jsx'
import { Field, Input, Select, Button } from './FormField.jsx'
import { allDoctors } from '../demo/data/users.js'

const DEPARTMENTS = ['Oncology', 'Cardiology', 'General Medicine', 'Pediatrics']

function calcAge(dob) {
  if (!dob) return ''
  const d = new Date(dob)
  const diff = Date.now() - d.getTime()
  return Math.max(0, Math.floor(diff / (365.25 * 24 * 3600 * 1000)))
}

export default function RegisterPatientForm({ onDone, onUseExisting, prefill }) {
  const { state, registerPatient } = useActions()
  const { push } = useToast()
  const [form, setForm] = useState({
    name: '', dob: '', gender: 'Male', phone: '', whatsapp: '', email: '',
    nationality: '', language: '', address: '', emergencyContact: '',
    passportId: '', referredBy: '', department: 'General Medicine', doctorId: allDoctors[2]?.id || allDoctors[0].id,
    ...prefill,
  })
  const [submitting, setSubmitting] = useState(false)
  const [duplicateMatch, setDuplicateMatch] = useState(null)

  function set(key, value) { setForm(f => ({ ...f, [key]: value })); setDuplicateMatch(null) }

  function findDuplicate() {
    const phone = form.phone.trim()
    const email = form.email.trim().toLowerCase()
    return state.patients.find(p => (phone && p.phone === phone) || (email && p.email?.toLowerCase() === email))
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!form.name || !form.dob || !form.phone) return
    if (!duplicateMatch) {
      const existing = findDuplicate()
      if (existing) { setDuplicateMatch(existing); return }
    }
    setSubmitting(true)
    const patient = { ...form, age: Number(calcAge(form.dob)) }
    registerPatient(patient)
    push(`Patient registered successfully.`, 'success')
    setSubmitting(false)
    onDone?.()
  }

  const doctorsInDept = allDoctors.filter(d => d.department === form.department)

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {duplicateMatch && (
        <div className="border border-warning/30 bg-warning-tint rounded-xl p-4">
          <p className="text-sm font-semibold text-ink mb-1">An existing patient profile may already exist.</p>
          <p className="text-sm text-muted mb-3">We found a matching record by phone or email:</p>
          <div className="bg-surface rounded-lg border border-borderc p-3 mb-3 text-sm">
            <p className="font-medium text-ink">{duplicateMatch.name} <span className="font-mono text-xs text-muted">— {duplicateMatch.id}</span></p>
            <p className="text-xs text-muted mt-0.5">{duplicateMatch.phone} · {duplicateMatch.email || 'no email on file'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => onUseExisting ? onUseExisting(duplicateMatch) : onDone?.()}>Use Existing Patient</Button>
            <Button type="button" variant="secondary" onClick={handleSubmit}>Continue and Create New Profile Anyway</Button>
          </div>
        </div>
      )}
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Full Name" required><Input required value={form.name} onChange={e => set('name', e.target.value)} placeholder="Full legal name" /></Field>
        <Field label="Date of Birth" required><Input type="date" required value={form.dob} onChange={e => set('dob', e.target.value)} /></Field>
        <Field label="Gender" required>
          <Select value={form.gender} onChange={e => set('gender', e.target.value)}>
            <option>Male</option><option>Female</option><option>Other</option>
          </Select>
        </Field>
        <Field label="Phone" required><Input required value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="+992 ..." /></Field>
        <Field label="WhatsApp"><Input value={form.whatsapp} onChange={e => set('whatsapp', e.target.value)} placeholder="+992 ..." /></Field>
        <Field label="Email"><Input type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="name@example.com" /></Field>
        <Field label="Nationality"><Input value={form.nationality} onChange={e => set('nationality', e.target.value)} /></Field>
        <Field label="Preferred Language"><Input value={form.language} onChange={e => set('language', e.target.value)} /></Field>
        <Field label="Passport / ID"><Input value={form.passportId} onChange={e => set('passportId', e.target.value)} /></Field>
        <Field label="Referred By"><Input value={form.referredBy} onChange={e => set('referredBy', e.target.value)} placeholder="Self, clinic, doctor…" /></Field>
        <Field label="Department" required>
          <Select value={form.department} onChange={e => { set('department', e.target.value); }}>
            {DEPARTMENTS.map(d => <option key={d}>{d}</option>)}
          </Select>
        </Field>
        <Field label="Assign Doctor">
          <Select value={form.doctorId} onChange={e => set('doctorId', e.target.value)}>
            {(doctorsInDept.length ? doctorsInDept : allDoctors).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        </Field>
      </div>
      <Field label="Address"><Input value={form.address} onChange={e => set('address', e.target.value)} placeholder="Street, city" /></Field>
      <Field label="Emergency Contact"><Input value={form.emergencyContact} onChange={e => set('emergencyContact', e.target.value)} placeholder="Name (relation) — phone" /></Field>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" disabled={submitting}>Register Patient</Button>
      </div>
    </form>
  )
}
