import React, { useCallback, useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import { Field, Input, Button } from '../../components/FormField.jsx'
import RefreshButton from '../../components/RefreshButton.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { translateGender } from '../../utils/enumLabels.js'
import { useToast } from '../../components/Toast.jsx'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { omitEmpty } from '../../utils/object.js'
import { formatDate } from '../../utils/dates.js'

// Backend's SELF_EDITABLE_FIELDS whitelist (patientService.js) — identity
// fields (name/dob/gender/passport) and staff-owned fields (department,
// referredBy, primaryDoctorId, status) are not included here because the
// backend rejects them from a patient PATCH; this list only mirrors what
// the API actually allows, it doesn't invent the boundary.
const EDITABLE_FIELDS = ['phone', 'whatsapp', 'email', 'address', 'emergencyContact', 'nationality', 'country', 'preferredLanguage']

export default function PatientProfile() {
  const { t } = useTranslation()
  const { push } = useToast()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [patient, setPatient] = useState(null)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const profile = await patientService.getMyProfile()
      setPatient(profile)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  function startEditing() {
    setForm(Object.fromEntries(EDITABLE_FIELDS.map(f => [f, patient[f] || ''])))
    setFieldErrors({})
    setEditing(true)
  }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    setFieldErrors({})
    try {
      const updated = await patientService.updateMyProfile(patient._id, omitEmpty(form))
      setPatient(updated)
      setEditing(false)
      push(t('portal.profileUpdated'), 'success')
    } catch (err) {
      setFieldErrors(err.fieldErrorMap ? err.fieldErrorMap() : {})
      push(getErrorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Layout title={t('pageTitles.myProfile')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('pageTitles.myProfile')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </Layout>
    )
  }
  if (!patient) return <Layout title={t('pageTitles.myProfile')}><p className="text-sm text-muted">{t('portal.noRecordLinked')}</p></Layout>

  return (
    <Layout title={t('pageTitles.myProfile')}>
      <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card max-w-2xl">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-ink">{patient.name}</h2>
            <p className="text-sm text-muted font-mono">MRN {patient.mrn}</p>
          </div>
          <div className="flex items-center gap-2">
            {/* Only shown outside edit mode — never lets a refresh
                silently overwrite an in-progress, unsaved edit. */}
            {!editing && <RefreshButton onRefresh={load} />}
            <Badge status={patient.status} />
          </div>
        </div>

        {!editing ? (
          <>
            <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <Fact label="Date of Birth" value={formatDate(patient.dob)} />
              <Fact label="Age / Gender" value={`${patient.age ?? '—'} · ${translateGender(t, patient.gender)}`} />
              <Fact label="Phone" value={patient.phone} mono />
              <Fact label="WhatsApp" value={patient.whatsapp} mono />
              <Fact label="Email" value={patient.email} />
              <Fact label="Nationality" value={patient.nationality} />
              <Fact label="Country" value={patient.country} />
              <Fact label="Preferred Language" value={patient.preferredLanguage} />
              <Fact label="Passport / ID" value={patient.passportId} mono />
              <Fact label="Address" value={patient.address} />
              <Fact label="Emergency Contact" value={patient.emergencyContact} />
              <Fact label="Department" value={patient.departmentCode} />
              <Fact label="Registered" value={formatDate(patient.createdAt)} />
            </dl>
            <div className="mt-5 pt-4 border-t border-borderc flex items-center justify-between gap-3 flex-wrap">
              <p className="text-xs text-muted">Your name, date of birth, gender and passport/ID can only be changed by hospital staff.</p>
              <Button variant="secondary" onClick={startEditing}>{t('portal.editProfile')}</Button>
            </div>
          </>
        ) : (
          <form onSubmit={handleSave} className="grid sm:grid-cols-2 gap-4">
            <Field label="Phone" hint={fieldErrors.phone}>
              <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
            </Field>
            <Field label="WhatsApp" hint={fieldErrors.whatsapp}>
              <Input value={form.whatsapp} onChange={e => setForm(f => ({ ...f, whatsapp: e.target.value }))} />
            </Field>
            <Field label="Email" hint={fieldErrors.email}>
              <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
            </Field>
            <Field label="Nationality" hint={fieldErrors.nationality}>
              <Input value={form.nationality} onChange={e => setForm(f => ({ ...f, nationality: e.target.value }))} />
            </Field>
            <Field label="Country" hint={fieldErrors.country}>
              <Input value={form.country} onChange={e => setForm(f => ({ ...f, country: e.target.value }))} />
            </Field>
            <Field label="Preferred Language" hint={fieldErrors.preferredLanguage}>
              <Input value={form.preferredLanguage} onChange={e => setForm(f => ({ ...f, preferredLanguage: e.target.value }))} />
            </Field>
            <Field label="Address" hint={fieldErrors.address}>
              <Input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
            </Field>
            <Field label="Emergency Contact" hint={fieldErrors.emergencyContact}>
              <Input value={form.emergencyContact} onChange={e => setForm(f => ({ ...f, emergencyContact: e.target.value }))} />
            </Field>
            <div className="sm:col-span-2 flex items-center gap-2 pt-2">
              <Button type="submit" disabled={saving}>{t('portal.saveChanges')}</Button>
              <Button type="button" variant="secondary" disabled={saving} onClick={() => setEditing(false)}>{t('common.cancel')}</Button>
            </div>
          </form>
        )}
      </div>
    </Layout>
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
