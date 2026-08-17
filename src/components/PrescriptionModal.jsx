import React, { useState } from 'react'
import { useActions } from '../demo/store/actions.js'
import { useToast } from './Toast.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Select, Button } from './FormField.jsx'
import { medicineCatalog } from '../demo/data/medicines.js'
import { uid } from '../utils/ids.js'

const EMPTY_LINE = () => ({ id: uid(), medicineId: medicineCatalog[0].id, name: medicineCatalog[0].name, dose: '', frequency: '2 times daily', duration: '5 days', quantity: 10, instructions: '' })

export default function PrescriptionModal({ open, onClose, patient, consultationId }) {
  const { createPrescription } = useActions()
  const { push } = useToast()
  const [lines, setLines] = useState([EMPTY_LINE()])

  function updateLine(id, key, value) {
    setLines(ls => ls.map(l => {
      if (l.id !== id) return l
      if (key === 'medicineId') {
        const med = medicineCatalog.find(m => m.id === value)
        return { ...l, medicineId: value, name: med.name }
      }
      return { ...l, [key]: value }
    }))
  }

  function addLine() { setLines(ls => [...ls, EMPTY_LINE()]) }
  function removeLine(id) { setLines(ls => ls.filter(l => l.id !== id)) }

  function handleSubmit(e) {
    e.preventDefault()
    createPrescription({ patientId: patient.id, doctorId: patient.doctorId, consultationId, medicines: lines })
    push('Prescription created — status: Pending Pharmacy.', 'success')
    onClose()
    setLines([EMPTY_LINE()])
  }

  return (
    <Modal open={open} onClose={onClose} title={`Create Prescription — ${patient?.name || ''}`} wide>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-4">
          {lines.map((l, i) => (
            <div key={l.id} className="border border-borderc rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-muted uppercase tracking-wide">Medicine {i + 1}</span>
                {lines.length > 1 && <button type="button" onClick={() => removeLine(l.id)} className="text-xs text-danger hover:underline">Remove</button>}
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="Medicine">
                  <Select value={l.medicineId} onChange={e => updateLine(l.id, 'medicineId', e.target.value)}>
                    {medicineCatalog.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </Select>
                </Field>
                <Field label="Dose"><Input required value={l.dose} onChange={e => updateLine(l.id, 'dose', e.target.value)} placeholder="e.g. 500 mg" /></Field>
                <Field label="Frequency">
                  <Select value={l.frequency} onChange={e => updateLine(l.id, 'frequency', e.target.value)}>
                    <option>Once daily</option><option>2 times daily</option><option>3 times daily</option><option>As needed</option>
                  </Select>
                </Field>
                <Field label="Duration"><Input value={l.duration} onChange={e => updateLine(l.id, 'duration', e.target.value)} placeholder="e.g. 5 days" /></Field>
                <Field label="Quantity"><Input type="number" min={1} value={l.quantity} onChange={e => updateLine(l.id, 'quantity', Number(e.target.value))} /></Field>
                <Field label="Instructions"><Input value={l.instructions} onChange={e => updateLine(l.id, 'instructions', e.target.value)} placeholder="e.g. After food" /></Field>
              </div>
            </div>
          ))}
        </div>
        <button type="button" onClick={addLine} className="text-sm text-brand-dark font-medium self-start hover:underline">+ Add another medicine</button>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Save Prescription</Button>
        </div>
      </form>
    </Modal>
  )
}
