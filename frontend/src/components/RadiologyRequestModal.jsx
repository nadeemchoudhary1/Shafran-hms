import React, { useState } from 'react'
import * as radiologyService from '../api/radiologyService.js'
import { getErrorMessage } from '../api/errors.js'
import { useToast } from './Toast.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Select, Textarea, Button } from './FormField.jsx'

// Backend's real modality enum (config/radiologyStatus.js) — note "CT"
// not "CT Scan", and no STAT priority (RADIOLOGY_PRIORITIES is only
// Routine/Urgent), both different from the old mock UI's values.
const MODALITIES = [
  { value: 'X-Ray', key: 'radiology.xray' },
  { value: 'Ultrasound', key: 'radiology.ultrasound' },
  { value: 'CT', key: 'radiology.ct' },
  { value: 'MRI', key: 'radiology.mri' },
  { value: 'Other', key: 'radiology.other' },
]

// Step 14D — real backend request creation via POST /radiology/requests.
// The backend requires a `studyName` the old mock UI never collected
// (only "Study Type" + "Body Part") — derived here from modality + body
// part rather than adding a new field, to avoid redesigning this form.
export default function RadiologyRequestModal({ open, onClose, patientName, visitId, consultationId, onCreated }) {
  const { push } = useToast()
  const { t } = useTranslation()
  const [form, setForm] = useState({ modality: 'X-Ray', bodyPart: '', priority: 'Routine', notes: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!visitId) return
    setSaving(true)
    setError(null)
    try {
      const studyName = form.bodyPart.trim() ? `${form.modality} — ${form.bodyPart.trim()}` : form.modality
      const request = await radiologyService.createRadiologyRequest({
        visitId,
        consultationId,
        modality: form.modality,
        studyName,
        priority: form.priority,
        clinicalIndication: form.notes || undefined,
      })
      push(t('radiology.requestCreated'), 'success')
      onCreated?.(request)
      onClose()
      setForm({ modality: 'X-Ray', bodyPart: '', priority: 'Routine', notes: '' })
    } catch (err) {
      setError(getErrorMessage(err))
      push(getErrorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`${t('radiology.createRequest')} — ${patientName || ''}`}>
      {!visitId && <p className="text-sm text-warning mb-3">A visit is required before a radiology request can be created — open this patient from today's checked-in appointment first.</p>}
      {error && <p className="text-sm text-danger mb-3">{error}</p>}
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label={t('radiology.studyType')} required>
          <Select value={form.modality} onChange={e => set('modality', e.target.value)}>
            {MODALITIES.map(s => <option key={s.value} value={s.value}>{t(s.key)}</option>)}
          </Select>
        </Field>
        <Field label="Body Part / Region"><Input value={form.bodyPart} onChange={e => set('bodyPart', e.target.value)} placeholder="e.g. Chest, Abdomen" /></Field>
        <Field label={t('common.priority')} required>
          <Select value={form.priority} onChange={e => set('priority', e.target.value)}>
            <option value="Routine">{t('priority.Routine')}</option><option value="Urgent">{t('priority.Urgent')}</option>
          </Select>
        </Field>
        <Field label={t('common.notes')}><Textarea rows={2} value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Any additional instructions…" /></Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" disabled={saving || !visitId}>{t('radiology.createRequest')}</Button>
        </div>
      </form>
    </Modal>
  )
}
