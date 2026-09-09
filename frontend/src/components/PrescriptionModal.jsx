import React, { useEffect, useState } from 'react'
import * as prescriptionService from '../api/prescriptionService.js'
import * as pharmacyService from '../api/pharmacyService.js'
import { getErrorMessage } from '../api/errors.js'
import { useToast } from './Toast.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Select, Button } from './FormField.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'

const EMPTY_LINE = () => ({ medicineId: '', dose: '', frequency: '2 times daily', duration: '5 days', quantity: 10, instructions: '' })

// Step 14E — real backend prescription creation via POST
// /pharmacy/prescriptions (requires both visitId and consultationId — a
// prescription must be tied to an active consultation). The backend
// requires two steps to reach the state Pharmacy can act on
// (Draft → Finalized, via the dedicated finalize endpoint) — "Save
// Draft" and "Create & Finalize" below cover both, matching
// ConsultationModal's pattern from Step 14C.
export default function PrescriptionModal({ open, onClose, patientName, visitId, consultationId, onCreated }) {
  const { t } = useTranslation()
  const { push } = useToast()
  const [catalog, setCatalog] = useState(null)
  const [lines, setLines] = useState([EMPTY_LINE()])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!open) return
    setLines([EMPTY_LINE()])
    setError(null)
    pharmacyService.listMedicines({ isActive: true, limit: 100 })
      .then(({ items }) => {
        setCatalog(items)
        if (items.length) setLines([{ ...EMPTY_LINE(), medicineId: items[0]._id }])
      })
      .catch(() => setCatalog([]))
  }, [open])

  function updateLine(index, key, value) {
    setLines(ls => ls.map((l, i) => i === index ? { ...l, [key]: value } : l))
  }

  function addLine() { setLines(ls => [...ls, { ...EMPTY_LINE(), medicineId: catalog?.[0]?._id || '' }]) }
  function removeLine(index) { setLines(ls => ls.filter((_, i) => i !== index)) }

  function toItems() {
    return lines.map(l => ({
      medicineId: l.medicineId,
      dosage: l.dose || undefined,
      frequency: l.frequency || undefined,
      duration: l.duration || undefined,
      quantity: Number(l.quantity) || 1,
      instructions: l.instructions || undefined,
    }))
  }

  async function handleSubmit(finalize) {
    if (!visitId || !consultationId || lines.some(l => !l.medicineId)) return
    setSaving(true)
    setError(null)
    try {
      const prescription = await prescriptionService.createPrescription({
        visitId, consultationId, items: toItems(),
      })
      if (finalize) {
        await prescriptionService.finalizePrescription(prescription._id)
        push('Prescription created and finalized — visible to Pharmacy.', 'success')
      } else {
        push('Prescription saved as draft.', 'success')
      }
      onCreated?.(prescription)
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
      push(getErrorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Create Prescription — ${patientName || ''}`} wide>
      {(!visitId || !consultationId) && (
        <p className="text-sm text-warning mb-3">A visit and an open consultation are required before a prescription can be created.</p>
      )}
      {error && <p className="text-sm text-danger mb-3">{error}</p>}
      <form onSubmit={e => { e.preventDefault(); handleSubmit(true) }} className="flex flex-col gap-4">
        <div className="flex flex-col gap-4">
          {lines.map((l, i) => (
            <div key={i} className="border border-borderc rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-muted uppercase tracking-wide">Medicine {i + 1}</span>
                {lines.length > 1 && <button type="button" onClick={() => removeLine(i)} className="text-xs text-danger hover:underline">{t('common.remove')}</button>}
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="Medicine" required>
                  {catalog === null ? (
                    <Input disabled value="Loading medicine catalog…" />
                  ) : catalog.length ? (
                    <Select required value={l.medicineId} onChange={e => updateLine(i, 'medicineId', e.target.value)}>
                      <option value="">Select medicine…</option>
                      {catalog.map(m => <option key={m._id} value={m._id}>{m.name}{m.strength ? ` (${m.strength})` : ''}</option>)}
                    </Select>
                  ) : (
                    <Input disabled value="No medicines in the catalog yet" />
                  )}
                </Field>
                <Field label="Dose"><Input value={l.dose} onChange={e => updateLine(i, 'dose', e.target.value)} placeholder="e.g. 500 mg" /></Field>
                <Field label="Frequency">
                  <Select value={l.frequency} onChange={e => updateLine(i, 'frequency', e.target.value)}>
                    <option>Once daily</option><option>2 times daily</option><option>3 times daily</option><option>As needed</option>
                  </Select>
                </Field>
                <Field label="Duration"><Input value={l.duration} onChange={e => updateLine(i, 'duration', e.target.value)} placeholder="e.g. 5 days" /></Field>
                <Field label="Quantity"><Input type="number" min={1} value={l.quantity} onChange={e => updateLine(i, 'quantity', e.target.value)} /></Field>
                <Field label="Instructions"><Input value={l.instructions} onChange={e => updateLine(i, 'instructions', e.target.value)} placeholder="e.g. After food" /></Field>
              </div>
            </div>
          ))}
        </div>
        <button type="button" onClick={addLine} disabled={!catalog?.length} className="text-sm text-brand-dark font-medium self-start hover:underline disabled:opacity-50">+ Add another medicine</button>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="button" variant="secondary" disabled={saving || !visitId || !consultationId || !catalog?.length} onClick={() => handleSubmit(false)}>Save Draft</Button>
          <Button type="submit" disabled={saving || !visitId || !consultationId || !catalog?.length}>Create &amp; Finalize</Button>
        </div>
      </form>
    </Modal>
  )
}
