import React, { useState } from 'react'
import { useActions } from '../demo/store/actions.js'
import { useToast } from './Toast.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'
import Modal from './Modal.jsx'
import { Field, Select, Textarea, Button } from './FormField.jsx'
import { BEDS } from '../demo/data/wards.js'

export default function AdmitPatientModal({ open, onClose }) {
  const { state, admitPatient } = useActions()
  const { push } = useToast()
  const { t } = useTranslation()

  const admittedBedIds = new Set(state.ipdAdmissions.filter(a => a.status === 'Admitted').map(a => a.bedId))
  const availableBeds = BEDS.filter(b => !admittedBedIds.has(b.id))

  const [form, setForm] = useState({
    patientId: state.patients[0]?.id || '', bedId: availableBeds[0]?.id || '',
    attendingDoctorId: state.doctors[0]?.id || '', diagnosis: '',
  })

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  function handleSubmit(e) {
    e.preventDefault()
    if (!form.patientId || !form.bedId || !form.attendingDoctorId) return
    admitPatient(form)
    push('Patient admitted to IPD.', 'success')
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={t('ipd.admitPatient')}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label={t('common.patient')} required>
          <Select required value={form.patientId} onChange={e => set('patientId', e.target.value)}>
            {state.patients.map(p => <option key={p.id} value={p.id}>{p.name} — {p.id}</option>)}
          </Select>
        </Field>
        <Field label={t('ipd.assignBed')} required hint={!availableBeds.length ? 'No beds currently available.' : undefined}>
          <Select required value={form.bedId} onChange={e => set('bedId', e.target.value)}>
            {availableBeds.length === 0 && <option value="">No beds available</option>}
            {availableBeds.map(b => <option key={b.id} value={b.id}>{b.ward} · Room {b.room} · Bed {b.bed}</option>)}
          </Select>
        </Field>
        <Field label={t('ipd.attendingDoctor')} required>
          <Select required value={form.attendingDoctorId} onChange={e => set('attendingDoctorId', e.target.value)}>
            {state.doctors.map(d => <option key={d.id} value={d.id}>{d.name} — {d.department}</option>)}
          </Select>
        </Field>
        <Field label={t('ipd.diagnosis')}>
          <Textarea rows={2} value={form.diagnosis} onChange={e => set('diagnosis', e.target.value)} placeholder="Admitting diagnosis / reason for admission…" />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" disabled={!availableBeds.length}>{t('ipd.admitPatient')}</Button>
        </div>
      </form>
    </Modal>
  )
}
