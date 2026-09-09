import React, { useEffect, useState } from 'react'
import * as labService from '../api/labService.js'
import { getErrorMessage } from '../api/errors.js'
import { useToast } from './Toast.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Select, Textarea, Button } from './FormField.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'

const FALLBACK_TESTS = ['CBC', 'Blood Glucose', 'Liver Function Test', 'Kidney Function Test', 'Lipid Profile', 'Urinalysis', 'Thyroid Panel', 'STAT Electrolytes']

// Step 14D — real backend order creation via POST /lab/orders. The test
// picker prefers the real lab test catalog (GET /lab/tests); if the
// catalog is empty (nothing seeded yet), it falls back to a free-text
// input rather than a hardcoded list pretending to be real data.
export default function LabOrderModal({ open, onClose, patientName, visitId, consultationId, onCreated }) {
  const { t } = useTranslation()
  const { push } = useToast()
  const [catalog, setCatalog] = useState(null)
  const [form, setForm] = useState({ test: '', customTest: '', priority: 'Routine', notes: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!open) return
    setForm({ test: '', customTest: '', priority: 'Routine', notes: '' })
    setError(null)
    labService.listLabTestCatalog({ isActive: true, limit: 100 })
      .then(({ items }) => {
        setCatalog(items)
        if (items.length) setForm(f => ({ ...f, test: items[0].name }))
      })
      .catch(() => setCatalog([]))
  }, [open])

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  async function handleSubmit(e) {
    e.preventDefault()
    const testName = catalog?.length ? form.test : form.customTest.trim()
    if (!testName || !visitId) return
    setSaving(true)
    setError(null)
    try {
      const order = await labService.createLabOrder({
        visitId,
        consultationId,
        tests: [{ name: testName }],
        priority: form.priority,
        clinicalIndication: form.notes || undefined,
      })
      push('Lab order created — status: Pending.', 'success')
      onCreated?.(order)
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
      push(getErrorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Order Lab Test — ${patientName || ''}`}>
      {!visitId && <p className="text-sm text-warning mb-3">A visit is required before a lab order can be created — open this patient from today's checked-in appointment first.</p>}
      {error && <p className="text-sm text-danger mb-3">{error}</p>}
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label="Test" required>
          {catalog === null ? (
            <Input disabled value="Loading test catalog…" />
          ) : catalog.length ? (
            <Select value={form.test} onChange={e => set('test', e.target.value)}>
              {catalog.map(t => <option key={t._id} value={t.name}>{t.name}</option>)}
            </Select>
          ) : (
            <Input required value={form.customTest} onChange={e => set('customTest', e.target.value)} placeholder="e.g. CBC" list="lab-test-suggestions" />
          )}
          {catalog?.length === 0 && (
            <datalist id="lab-test-suggestions">
              {FALLBACK_TESTS.map(t => <option key={t} value={t} />)}
            </datalist>
          )}
        </Field>
        <Field label="Priority" required>
          <Select value={form.priority} onChange={e => set('priority', e.target.value)}>
            <option value="Routine">{t('priority.Routine')}</option><option value="Urgent">{t('priority.Urgent')}</option><option value="STAT">{t('priority.STAT')}</option>
          </Select>
        </Field>
        <Field label="Notes"><Textarea rows={2} value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Any additional instructions for the lab…" /></Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" disabled={saving || !visitId}>Create Lab Order</Button>
        </div>
      </form>
    </Modal>
  )
}
