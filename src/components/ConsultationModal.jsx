import React, { useState } from 'react'
import { useActions } from '../demo/store/actions.js'
import { useToast } from './Toast.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Textarea, Button } from './FormField.jsx'
import { todayISO } from '../utils/dates.js'

const EMPTY = {
  chiefComplaint: '', history: '', examination: '', diagnosis: '',
  investigationAdvised: '', treatmentPlan: '', advice: '',
  followUpDate: '', referral: '', notes: '',
}

export default function ConsultationModal({ open, onClose, patient, appointmentId, existing }) {
  const { saveConsultation } = useActions()
  const { push } = useToast()
  const [form, setForm] = useState(existing || EMPTY)

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  function submit(status) {
    saveConsultation({
      id: existing?.id, patientId: patient.id, appointmentId, doctorId: patient.doctorId,
      ...form, status,
    })
    push(status === 'Completed' ? 'Consultation completed.' : 'Consultation saved as draft.', 'success')
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={`Consultation — ${patient?.name || ''}`} wide>
      <form onSubmit={e => { e.preventDefault(); submit('Completed') }} className="flex flex-col gap-4">
        <Field label="Chief Complaint" required><Textarea rows={2} required value={form.chiefComplaint} onChange={e => set('chiefComplaint', e.target.value)} /></Field>
        <Field label="History"><Textarea rows={2} value={form.history} onChange={e => set('history', e.target.value)} /></Field>
        <Field label="Examination"><Textarea rows={2} value={form.examination} onChange={e => set('examination', e.target.value)} /></Field>
        <Field label="Diagnosis" required><Textarea rows={2} required value={form.diagnosis} onChange={e => set('diagnosis', e.target.value)} /></Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Investigation Advised"><Input value={form.investigationAdvised} onChange={e => set('investigationAdvised', e.target.value)} placeholder="e.g. CBC" /></Field>
          <Field label="Follow-up Date"><Input type="date" min={todayISO()} value={form.followUpDate} onChange={e => set('followUpDate', e.target.value)} /></Field>
        </div>
        <Field label="Treatment Plan"><Textarea rows={2} value={form.treatmentPlan} onChange={e => set('treatmentPlan', e.target.value)} /></Field>
        <Field label="Doctor Advice"><Textarea rows={2} value={form.advice} onChange={e => set('advice', e.target.value)} /></Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Referral"><Input value={form.referral} onChange={e => set('referral', e.target.value)} placeholder="e.g. Radiology" /></Field>
          <Field label="Notes"><Input value={form.notes} onChange={e => set('notes', e.target.value)} /></Field>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={() => submit('Draft')}>Save Draft</Button>
          <Button type="submit">Complete Consultation</Button>
        </div>
      </form>
    </Modal>
  )
}
