import React, { useEffect, useState } from 'react'
import * as pharmacyService from '../api/pharmacyService.js'
import { getErrorMessage } from '../api/errors.js'
import { useToast } from './Toast.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Select, Button } from './FormField.jsx'
import { todayISO } from '../utils/dates.js'
import { useTranslation } from '../i18n/I18nContext.jsx'

const NEW_MEDICINE = '__new__'

const EMPTY = {
  medicineId: '', name: '', genericName: '', dosageForm: '', strength: '', unit: '', category: '',
  batchNumber: '', expiryDate: '', supplier: '', purchasePrice: '', issuePrice: '', quantity: '', minStock: '',
  location: '',
}

// Step 14E — real backend stock intake via POST /pharmacy/batches (adds
// to an existing batch's quantity — never overwrites its expiryDate —
// or creates a new one; the backend requires an existing Medicine._id,
// never a free-typed medicine name, so a medicine not yet in the
// catalog is created first via POST /pharmacy/medicines, then stocked).
export default function AddStockModal({ open, onClose, onAdded }) {
  const { t } = useTranslation()
  const { push } = useToast()
  const [catalog, setCatalog] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!open) return
    setForm(EMPTY)
    setError(null)
    pharmacyService.listMedicines({ isActive: true, limit: 100 })
      .then(({ items }) => setCatalog(items))
      .catch(() => setCatalog([]))
  }, [open])

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  const isNewMedicine = form.medicineId === NEW_MEDICINE

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.batchNumber || !form.expiryDate || !form.quantity || !form.purchasePrice || !form.issuePrice) return
    if (isNewMedicine && !form.name.trim()) return
    if (!isNewMedicine && !form.medicineId) return

    setSaving(true)
    setError(null)
    try {
      let medicineId = form.medicineId
      if (isNewMedicine) {
        const medicine = await pharmacyService.createMedicine({
          name: form.name.trim(),
          genericName: form.genericName.trim() || undefined,
          dosageForm: form.dosageForm.trim() || undefined,
          strength: form.strength.trim() || undefined,
          unit: form.unit.trim() || undefined,
          category: form.category.trim() || undefined,
          minStock: form.minStock ? Number(form.minStock) : undefined,
        })
        medicineId = medicine._id
      }

      const { batch } = await pharmacyService.addStock({
        medicineId,
        batchNumber: form.batchNumber.trim(),
        expiryDate: form.expiryDate,
        supplier: form.supplier.trim() || undefined,
        purchasePrice: Number(form.purchasePrice),
        issuePrice: Number(form.issuePrice),
        quantity: Number(form.quantity),
        minStock: form.minStock ? Number(form.minStock) : undefined,
        location: form.location.trim() || undefined,
      })
      push(`${isNewMedicine ? form.name.trim() : catalog.find(m => m._id === medicineId)?.name} — batch ${batch.batchNumber} added to inventory.`, 'success')
      onAdded?.()
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
      push(getErrorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Add Medicine Stock" wide>
      {error && <p className="text-sm text-danger mb-3">{error}</p>}
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Medicine" required>
            {catalog === null ? (
              <Input disabled value="Loading medicine catalog…" />
            ) : (
              <Select required value={form.medicineId} onChange={e => set('medicineId', e.target.value)}>
                <option value="">Select medicine…</option>
                {catalog.map(m => <option key={m._id} value={m._id}>{m.name}{m.strength ? ` (${m.strength})` : ''}</option>)}
                <option value={NEW_MEDICINE}>+ Add New Medicine…</option>
              </Select>
            )}
          </Field>
          {isNewMedicine && (
            <>
              <Field label="Medicine Name" required><Input required value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Ceftriaxone" /></Field>
              <Field label="Generic Name"><Input value={form.genericName} onChange={e => set('genericName', e.target.value)} placeholder="e.g. Ceftriaxone Sodium" /></Field>
              <Field label="Dosage Form"><Input value={form.dosageForm} onChange={e => set('dosageForm', e.target.value)} placeholder="e.g. Tablet, Syrup, Injection" /></Field>
              <Field label="Strength"><Input value={form.strength} onChange={e => set('strength', e.target.value)} placeholder="e.g. 500mg" /></Field>
              <Field label="Unit"><Input value={form.unit} onChange={e => set('unit', e.target.value)} placeholder="e.g. tablet, ml, vial" /></Field>
              <Field label="Category"><Input value={form.category} onChange={e => set('category', e.target.value)} placeholder="e.g. Antibiotic" /></Field>
            </>
          )}
          <Field label="Batch Number" required><Input required value={form.batchNumber} onChange={e => set('batchNumber', e.target.value)} placeholder="e.g. CFT-2501" /></Field>
          <Field label="Expiry Date" required><Input type="date" required min={todayISO()} value={form.expiryDate} onChange={e => set('expiryDate', e.target.value)} /></Field>
          <Field label="Supplier"><Input value={form.supplier} onChange={e => set('supplier', e.target.value)} placeholder="e.g. MedSupply Co." /></Field>
          <Field label="Purchase Price" required><Input type="number" min={0} step="0.01" required value={form.purchasePrice} onChange={e => set('purchasePrice', e.target.value)} placeholder="0.00" /></Field>
          <Field label="Issue / Selling Price" required><Input type="number" min={0} step="0.01" required value={form.issuePrice} onChange={e => set('issuePrice', e.target.value)} placeholder="0.00" /></Field>
          <Field label="Quantity Received" required><Input type="number" min={1} required value={form.quantity} onChange={e => set('quantity', e.target.value)} /></Field>
          <Field label="Minimum Stock Level"><Input type="number" min={0} value={form.minStock} onChange={e => set('minStock', e.target.value)} placeholder="e.g. 40" /></Field>
          <Field label="Storage Location"><Input value={form.location} onChange={e => set('location', e.target.value)} placeholder="e.g. Shelf A-3" /></Field>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" disabled={saving || catalog === null}>Add Stock</Button>
        </div>
      </form>
    </Modal>
  )
}
