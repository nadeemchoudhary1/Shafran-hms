import React, { useState } from 'react'
import { useActions } from '../demo/store/actions.js'
import { useToast } from './Toast.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Select, Textarea, Button } from './FormField.jsx'
import { MEDICINE_CATEGORIES, SUPPLIERS, STORAGE_LOCATIONS } from '../demo/data/inventory.js'
import { todayISO } from '../utils/dates.js'

const EMPTY = {
  medicine: '', generic: '', category: MEDICINE_CATEGORIES[0], batch: '', expiry: '',
  supplier: SUPPLIERS[0], purchasePrice: '', sellingPrice: '', quantity: '', minStock: '',
  location: STORAGE_LOCATIONS[0], notes: '',
}

// New medicine stock intake — see blueprint §22.
export default function AddStockModal({ open, onClose }) {
  const { state, addInventoryStock } = useActions()
  const { push } = useToast()
  const [form, setForm] = useState(EMPTY)

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  function handleSubmit(e) {
    e.preventDefault()
    if (!form.medicine || !form.batch || !form.expiry || !form.quantity) return
    const existing = state.inventory.find(i => i.medicine.toLowerCase() === form.medicine.trim().toLowerCase())
    addInventoryStock({
      ...form,
      medicine: form.medicine.trim(),
      generic: form.generic.trim() || form.medicine.trim(),
      medicineId: existing?.medicineId,
      purchasePrice: Number(form.purchasePrice) || 0,
      sellingPrice: Number(form.sellingPrice) || 0,
      quantity: Number(form.quantity),
      minStock: Number(form.minStock) || 0,
    })
    push(`${form.medicine} — batch ${form.batch} added to inventory.`, 'success')
    setForm(EMPTY)
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title="Add Medicine Stock" wide>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Medicine Name" required><Input required value={form.medicine} onChange={e => set('medicine', e.target.value)} placeholder="e.g. Ceftriaxone" /></Field>
          <Field label="Generic Name"><Input value={form.generic} onChange={e => set('generic', e.target.value)} placeholder="e.g. Ceftriaxone Sodium" /></Field>
          <Field label="Category">
            <Select value={form.category} onChange={e => set('category', e.target.value)}>
              {MEDICINE_CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label="Batch Number" required><Input required value={form.batch} onChange={e => set('batch', e.target.value)} placeholder="e.g. CFT-2501" /></Field>
          <Field label="Expiry Date" required><Input type="date" required min={todayISO()} value={form.expiry} onChange={e => set('expiry', e.target.value)} /></Field>
          <Field label="Supplier">
            <Select value={form.supplier} onChange={e => set('supplier', e.target.value)}>
              {SUPPLIERS.map(s => <option key={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="Purchase Price"><Input type="number" min={0} step="0.01" value={form.purchasePrice} onChange={e => set('purchasePrice', e.target.value)} placeholder="0.00" /></Field>
          <Field label="Issue / Selling Price"><Input type="number" min={0} step="0.01" value={form.sellingPrice} onChange={e => set('sellingPrice', e.target.value)} placeholder="0.00" /></Field>
          <Field label="Quantity Received" required><Input type="number" min={1} required value={form.quantity} onChange={e => set('quantity', e.target.value)} /></Field>
          <Field label="Minimum Stock Level"><Input type="number" min={0} value={form.minStock} onChange={e => set('minStock', e.target.value)} placeholder="e.g. 40" /></Field>
          <Field label="Storage Location">
            <Select value={form.location} onChange={e => set('location', e.target.value)}>
              {STORAGE_LOCATIONS.map(l => <option key={l}>{l}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Notes"><Textarea rows={2} value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Optional notes…" /></Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Add Stock</Button>
        </div>
      </form>
    </Modal>
  )
}
