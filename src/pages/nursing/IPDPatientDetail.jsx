import React, { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import { Field, Input, Textarea, Select, Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useToast } from '../../components/Toast.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { BEDS, bedLabel } from '../../demo/data/wards.js'
import { formatDate, formatDateTime } from '../../utils/dates.js'

export default function IPDPatientDetail() {
  const { admissionId } = useParams()
  const navigate = useNavigate()
  const { state, recordVitals, addNursingNote, dischargeAdmission, transferAdmission } = useActions()
  const { push } = useToast()
  const { t } = useTranslation()

  const admission = state.ipdAdmissions.find(a => a.id === admissionId)
  const patient = admission && state.patients.find(p => p.id === admission.patientId)
  const doctor = admission && state.doctors.find(d => d.id === admission.attendingDoctorId)

  const [vitalsForm, setVitalsForm] = useState({ temperature: '', bloodPressure: '', pulse: '', spo2: '', respirationRate: '' })
  const [note, setNote] = useState('')
  const [transferBed, setTransferBed] = useState('')

  if (!admission || !patient) {
    return <Layout title="Admission not found"><p className="text-sm text-muted">Admission record not found.</p></Layout>
  }

  const vitalsHistory = state.vitals.filter(v => v.admissionId === admission.id).sort((a, b) => new Date(b.recordedAt) - new Date(a.recordedAt))
  const notes = state.nursingNotes.filter(n => n.admissionId === admission.id).sort((a, b) => new Date(b.recordedAt) - new Date(a.recordedAt))
  const admittedBedIds = new Set(state.ipdAdmissions.filter(a => a.status === 'Admitted').map(a => a.bedId))
  const availableBeds = BEDS.filter(b => !admittedBedIds.has(b.id))

  function submitVitals(e) {
    e.preventDefault()
    recordVitals({ admissionId: admission.id, patientId: patient.id, ...vitalsForm })
    push('Vitals recorded.', 'success')
    setVitalsForm({ temperature: '', bloodPressure: '', pulse: '', spo2: '', respirationRate: '' })
  }

  function submitNote(e) {
    e.preventDefault()
    if (!note.trim()) return
    addNursingNote({ admissionId: admission.id, patientId: patient.id, note: note.trim() })
    push('Nursing note added.', 'success')
    setNote('')
  }

  function handleDischarge() {
    dischargeAdmission(admission.id)
    push('Patient discharged.', 'success')
  }

  function handleTransfer() {
    if (!transferBed) return
    transferAdmission(admission.id, transferBed)
    push('Patient transferred to new bed.', 'success')
    setTransferBed('')
  }

  return (
    <Layout title={`${t('ipd.title')} — ${patient.name}`}>
      <Button variant="ghost" onClick={() => navigate('/nursing/ipd')} className="mb-4 !px-0">← {t('common.back')}</Button>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-1 flex flex-col gap-5">
          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-semibold text-ink">{t('ipd.admissionDetails')}</h3>
              <Badge status={admission.status} />
            </div>
            <dl className="flex flex-col gap-2.5 text-sm">
              <Row label={t('common.patient')} value={patient.name} />
              <Row label={t('common.mrn')} value={patient.id} mono />
              <Row label={t('ipd.bed')} value={bedLabel(admission.bedId)} />
              <Row label={t('ipd.admissionDate')} value={formatDate(admission.admissionDate)} />
              <Row label={t('ipd.attendingDoctor')} value={doctor?.name} />
              <Row label={t('ipd.diagnosis')} value={admission.diagnosis || '—'} />
            </dl>
            {admission.status === 'Admitted' && (
              <div className="flex flex-col gap-3 mt-4 pt-4 border-t border-borderc">
                <div className="flex gap-2">
                  <Select value={transferBed} onChange={e => setTransferBed(e.target.value)} className="!w-full">
                    <option value="">{t('ipd.transferPatient')}…</option>
                    {availableBeds.map(b => <option key={b.id} value={b.id}>{b.ward} · Room {b.room} · Bed {b.bed}</option>)}
                  </Select>
                  <Button variant="secondary" onClick={handleTransfer} disabled={!transferBed}>{t('ipd.transferPatient')}</Button>
                </div>
                <Button variant="danger" onClick={handleDischarge}>{t('ipd.dischargePatient')}</Button>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 flex flex-col gap-5">
          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <h3 className="font-display font-semibold text-ink mb-4">{t('ipd.updateVitals')}</h3>
            <form onSubmit={submitVitals} className="grid sm:grid-cols-3 gap-3 mb-4">
              <Field label={t('ipd.temperature')}><Input value={vitalsForm.temperature} onChange={e => setVitalsForm(f => ({ ...f, temperature: e.target.value }))} placeholder="37.0" /></Field>
              <Field label={t('ipd.bloodPressure')}><Input value={vitalsForm.bloodPressure} onChange={e => setVitalsForm(f => ({ ...f, bloodPressure: e.target.value }))} placeholder="120/80" /></Field>
              <Field label={t('ipd.pulse')}><Input value={vitalsForm.pulse} onChange={e => setVitalsForm(f => ({ ...f, pulse: e.target.value }))} placeholder="76" /></Field>
              <Field label={t('ipd.spo2')}><Input value={vitalsForm.spo2} onChange={e => setVitalsForm(f => ({ ...f, spo2: e.target.value }))} placeholder="98" /></Field>
              <Field label={t('ipd.respirationRate')}><Input value={vitalsForm.respirationRate} onChange={e => setVitalsForm(f => ({ ...f, respirationRate: e.target.value }))} placeholder="16" /></Field>
              <div className="flex items-end"><Button type="submit" className="w-full">{t('common.save')}</Button></div>
            </form>
            <p className="text-xs font-medium text-muted uppercase tracking-wide mb-2">{t('ipd.vitalsHistory')}</p>
            <div className="flex flex-col divide-y divide-borderc max-h-56 overflow-y-auto">
              {vitalsHistory.length === 0 && <p className="text-sm text-muted py-2">No vitals recorded yet.</p>}
              {vitalsHistory.map(v => (
                <div key={v.id} className="py-2 text-sm flex flex-wrap items-center justify-between gap-2">
                  <span>{t('ipd.temperature').split(' (')[0]}: {v.temperature}°C · BP: {v.bloodPressure} · Pulse: {v.pulse} · SpO₂: {v.spo2}%</span>
                  <span className="text-xs text-muted font-mono">{formatDateTime(v.recordedAt)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <h3 className="font-display font-semibold text-ink mb-4">{t('ipd.nursingNotes')}</h3>
            <form onSubmit={submitNote} className="flex flex-col gap-2 mb-4">
              <Textarea rows={2} value={note} onChange={e => setNote(e.target.value)} placeholder="Add a nursing / ward note…" />
              <Button type="submit" className="self-end">{t('ipd.addNote')}</Button>
            </form>
            <div className="flex flex-col gap-3 max-h-64 overflow-y-auto">
              {notes.length === 0 && <p className="text-sm text-muted">No notes yet.</p>}
              {notes.map(n => (
                <div key={n.id} className="text-sm bg-base/60 rounded-md px-3 py-2">
                  <p>{n.note}</p>
                  <p className="text-xs text-muted mt-1 font-mono">{formatDateTime(n.recordedAt)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  )
}

function Row({ label, value, mono }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-muted uppercase tracking-wide">{label}</span>
      <span className={mono ? 'font-mono text-xs' : 'text-right'}>{value}</span>
    </div>
  )
}
