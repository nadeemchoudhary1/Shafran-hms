import React, { useState } from 'react'
import { useActions } from '../demo/store/actions.js'
import { useToast } from './Toast.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Select, Textarea, Button } from './FormField.jsx'

const STUDY_TYPES = [
  { value: 'X-Ray', key: 'radiology.xray' },
  { value: 'Ultrasound', key: 'radiology.ultrasound' },
  { value: 'CT Scan', key: 'radiology.ct' },
  { value: 'MRI', key: 'radiology.mri' },
  { value: 'Other', key: 'radiology.other' },
]

export default function RadiologyRequestModal({ open, onClose, patient, consultationId }) {
  const { createRadiologyRequest } = useActions()
  const { push } = useToast()
  const { t } = useTranslation()
  const [form, setForm] = useState({ studyType: 'X-Ray', bodyPart: '', priority: 'Routine', notes: '' })

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  function handleSubmit(e) {
    e.preventDefault()
    createRadiologyRequest({ patientId: patient.id, doctorId: patient.doctorId, consultationId, ...form })
    push(t('radiology.requestCreated'), 'success')
    onClose()
    setForm({ studyType: 'X-Ray', bodyPart: '', priority: 'Routine', notes: '' })
  }

  return (
    <Modal open={open} onClose={onClose} title={`${t('radiology.createRequest')} — ${patient?.name || ''}`}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label={t('radiology.studyType')} required>
          <Select value={form.studyType} onChange={e => set('studyType', e.target.value)}>
            {STUDY_TYPES.map(s => <option key={s.value} value={s.value}>{t(s.key)}</option>)}
          </Select>
        </Field>
        <Field label="Body Part / Region"><Input value={form.bodyPart} onChange={e => set('bodyPart', e.target.value)} placeholder="e.g. Chest, Abdomen" /></Field>
        <Field label={t('common.priority')} required>
          <Select value={form.priority} onChange={e => set('priority', e.target.value)}>
            <option>Routine</option><option>Urgent</option><option>STAT</option>
          </Select>
        </Field>
        <Field label={t('common.notes')}><Textarea rows={2} value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Any additional instructions…" /></Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit">{t('radiology.createRequest')}</Button>
        </div>
      </form>
    </Modal>
  )
}
