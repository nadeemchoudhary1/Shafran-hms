import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../demo/store/StoreContext.jsx'
import { useToast } from '../components/Toast.jsx'
import { Field, Input, Select, Button } from '../components/FormField.jsx'

const EMPTY = {
  name: '', email: '', phone: '', password: '', confirmPassword: '',
  dob: '', gender: 'Male', nationality: '', language: '', address: '', passportId: '',
}

function calcAge(dob) {
  if (!dob) return 0
  const diff = Date.now() - new Date(dob).getTime()
  return Math.max(0, Math.floor(diff / (365.25 * 24 * 3600 * 1000)))
}

export default function PatientRegister() {
  const { state, dispatch } = useStore()
  const { push } = useToast()
  const navigate = useNavigate()

  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [duplicateMatch, setDuplicateMatch] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  function set(key, value) {
    setForm(f => ({ ...f, [key]: value }))
    setDuplicateMatch(null)
  }

  function validate() {
    const e = {}
    if (!form.name.trim()) e.name = 'Full name is required.'
    if (!form.email.trim()) e.email = 'Email is required.'
    if (!form.phone.trim()) e.phone = 'Phone is required.'
    if (!form.password || form.password.length < 6) e.password = 'Password must be at least 6 characters.'
    if (form.password !== form.confirmPassword) e.confirmPassword = 'Passwords do not match.'
    if (!form.dob) e.dob = 'Date of birth is required.'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function findDuplicate() {
    const email = form.email.trim().toLowerCase()
    const phone = form.phone.trim()
    return state.patients.find(p =>
      (email && p.email?.toLowerCase() === email) || (phone && p.phone === phone))
  }

  function accountForm() {
    return { email: form.email.trim(), phone: form.phone.trim(), password: form.password }
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!validate()) return
    const existing = findDuplicate()
    if (existing && !duplicateMatch) {
      setDuplicateMatch(existing)
      return
    }
    setSubmitting(true)
    if (duplicateMatch) {
      dispatch({ type: 'LINK_PATIENT_ACCOUNT', payload: { patientId: duplicateMatch.id, accountForm: accountForm() } })
      push(`Account linked to existing patient ${duplicateMatch.name} (${duplicateMatch.id}).`, 'success')
    } else {
      const patientForm = {
        name: form.name.trim(), dob: form.dob, age: calcAge(form.dob), gender: form.gender,
        phone: form.phone.trim(), whatsapp: form.phone.trim(), email: form.email.trim(),
        nationality: form.nationality, language: form.language, address: form.address,
        emergencyContact: '', passportId: form.passportId || '—',
        department: 'General Medicine', doctorId: '',
      }
      dispatch({ type: 'REGISTER_PATIENT_ACCOUNT', payload: { patientForm, accountForm: accountForm() } })
      push('Patient account created successfully. MRN generated.', 'success')
    }
    setSubmitting(false)
    navigate('/login', { replace: true })
  }

  function useExisting() {
    setSubmitting(true)
    dispatch({ type: 'LINK_PATIENT_ACCOUNT', payload: { patientId: duplicateMatch.id, accountForm: accountForm() } })
    push(`Account linked to existing patient ${duplicateMatch.name} (${duplicateMatch.id}).`, 'success')
    setSubmitting(false)
    navigate('/login', { replace: true })
  }

  function createAnyway() {
    setDuplicateMatch(null)
    setSubmitting(true)
    const patientForm = {
      name: form.name.trim(), dob: form.dob, age: calcAge(form.dob), gender: form.gender,
      phone: form.phone.trim(), whatsapp: form.phone.trim(), email: form.email.trim(),
      nationality: form.nationality, language: form.language, address: form.address,
      emergencyContact: '', passportId: form.passportId || '—',
      department: 'General Medicine', doctorId: '',
    }
    dispatch({ type: 'REGISTER_PATIENT_ACCOUNT', payload: { patientForm, accountForm: accountForm() } })
    push('Patient account created successfully. MRN generated.', 'success')
    setSubmitting(false)
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-ink flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-2xl bg-surface rounded-2xl overflow-hidden shadow-2xl">
        <div className="p-7 sm:p-10">
          <div className="flex items-center gap-2.5 mb-6">
            <div className="w-9 h-9 rounded-lg bg-saffron flex items-center justify-center font-display font-bold text-ink">S</div>
            <span className="font-display font-semibold text-lg text-ink">Shafran Hospital</span>
          </div>

          <h1 className="font-display text-2xl font-semibold text-ink mb-1">Create Patient Account</h1>
          <p className="text-sm text-muted mb-6">Register once to book appointments and manage your care online.</p>

          {duplicateMatch && (
            <div className="mb-6 border border-warning/30 bg-warning-tint rounded-xl p-4">
              <p className="text-sm font-semibold text-ink mb-1">An existing patient profile may already exist.</p>
              <p className="text-sm text-muted mb-3">We found a matching record by phone or email:</p>
              <div className="bg-surface rounded-lg border border-borderc p-3 mb-3 text-sm">
                <p className="font-medium text-ink">{duplicateMatch.name} <span className="font-mono text-xs text-muted">— {duplicateMatch.id}</span></p>
                <p className="text-xs text-muted mt-0.5">{duplicateMatch.phone} · {duplicateMatch.email || 'no email on file'}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={useExisting} disabled={submitting}>Use Existing Patient</Button>
                <Button type="button" variant="secondary" onClick={createAnyway} disabled={submitting}>Create New Profile Anyway</Button>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-6">
            <div>
              <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-3">Account Information</p>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Full Name" required hint={errors.name}>
                  <Input required value={form.name} onChange={e => set('name', e.target.value)} placeholder="Your full legal name" />
                </Field>
                <Field label="Email" required hint={errors.email}>
                  <Input type="email" required value={form.email} onChange={e => set('email', e.target.value)} placeholder="you@example.com" />
                </Field>
                <Field label="Phone" required hint={errors.phone}>
                  <Input required value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="+992 ..." />
                </Field>
                <div />
                <Field label="Password" required hint={errors.password}>
                  <Input type="password" required value={form.password} onChange={e => set('password', e.target.value)} placeholder="At least 6 characters" />
                </Field>
                <Field label="Confirm Password" required hint={errors.confirmPassword}>
                  <Input type="password" required value={form.confirmPassword} onChange={e => set('confirmPassword', e.target.value)} placeholder="Re-enter password" />
                </Field>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-3">Patient Information</p>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Date of Birth" required hint={errors.dob}>
                  <Input type="date" required value={form.dob} onChange={e => set('dob', e.target.value)} />
                </Field>
                <Field label="Gender" required>
                  <Select value={form.gender} onChange={e => set('gender', e.target.value)}>
                    <option>Male</option><option>Female</option><option>Other</option>
                  </Select>
                </Field>
                <Field label="Nationality"><Input value={form.nationality} onChange={e => set('nationality', e.target.value)} /></Field>
                <Field label="Preferred Language"><Input value={form.language} onChange={e => set('language', e.target.value)} /></Field>
                <Field label="Passport / ID"><Input value={form.passportId} onChange={e => set('passportId', e.target.value)} /></Field>
                <Field label="Address"><Input value={form.address} onChange={e => set('address', e.target.value)} placeholder="Street, city" /></Field>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <Button type="submit" className="w-full sm:w-auto" disabled={submitting || !!duplicateMatch}>Create Account</Button>
              <Button type="button" variant="secondary" className="w-full sm:w-auto" onClick={() => navigate('/login')}>Back to Login</Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
