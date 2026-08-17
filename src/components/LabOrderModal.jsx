import React, { useState } from 'react'
import { useActions } from '../demo/store/actions.js'
import { useToast } from './Toast.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Select, Textarea, Button } from './FormField.jsx'

const TESTS = ['CBC', 'Blood Glucose', 'Liver Function Test', 'Kidney Function Test', 'Lipid Profile', 'Urinalysis', 'Thyroid Panel', 'STAT Electrolytes']

export default function LabOrderModal({ open, onClose, patient, consultationId }) {
  const { createLabOrder } = useActions()
  const { push } = useToast()
  const [form, setForm] = useState({ test: TESTS[0], priority: 'Routine', notes: '' })

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  function handleSubmit(e) {
    e.preventDefault()
    createLabOrder({ patientId: patient.id, doctorId: patient.doctorId, consultationId, ...form })
    push('Lab order created — status: Pending.', 'success')
    onClose()
    setForm({ test: TESTS[0], priority: 'Routine', notes: '' })
  }

  return (
    <Modal open={open} onClose={onClose} title={`Order Lab Test — ${patient?.name || ''}`}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label="Test" required>
          <Select value={form.test} onChange={e => set('test', e.target.value)}>
            {TESTS.map(t => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <Field label="Priority" required>
          <Select value={form.priority} onChange={e => set('priority', e.target.value)}>
            <option>Routine</option><option>Urgent</option><option>STAT</option>
          </Select>
        </Field>
        <Field label="Notes"><Textarea rows={2} value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Any additional instructions for the lab…" /></Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Create Lab Order</Button>
        </div>
      </form>
    </Modal>
  )
}
