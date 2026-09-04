import React, { useState } from 'react'
import * as hospitalInventoryService from '../api/hospitalInventoryService.js'
import { getErrorMessage } from '../api/errors.js'
import { useToast } from './Toast.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Select, Textarea, Button } from './FormField.jsx'
import { todayISO } from '../utils/dates.js'

const ITEM_TYPES = ['Asset', 'Consumable', 'Equipment', 'Furniture', 'Supply', 'Other']
const CONDITIONS = ['New', 'Good', 'Fair', 'Damaged', 'Under Maintenance', 'Retired']

const EMPTY = {
  itemName: '', category: '', itemType: ITEM_TYPES[0], quantity: '', unit: 'piece',
  location: '', department: '', condition: CONDITIONS[0], supplier: '',
  purchaseDate: todayISO(), minimumStock: '', notes: '',
}

// Step 14H — real backend item creation via POST /hospital-inventory/items
// (server generates the itemCode and opens the initial quantity entirely
// in the availableQuantity bucket, with its own STOCK_IN transaction —
// never fabricated client-side). Completely separate from Pharmacy
// Inventory — no medicine/batch fields here.
export default function AddHospitalItemModal({ open, onClose, onAdded }) {
  const { push } = useToast()
  const { t } = useTranslation()
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.itemName.trim()) return
    setSaving(true)
    setError(null)
    try {
      const item = await hospitalInventoryService.createItem({
        itemName: form.itemName.trim(),
        category: form.category.trim() || undefined,
        itemType: form.itemType,
        quantity: form.quantity ? Number(form.quantity) : undefined,
        unit: form.unit.trim() || undefined,
        location: form.location.trim() || undefined,
        department: form.department.trim() || undefined,
        condition: form.condition,
        supplier: form.supplier.trim() || undefined,
        purchaseDate: form.purchaseDate || undefined,
        minimumStock: form.minimumStock ? Number(form.minimumStock) : undefined,
        notes: form.notes.trim() || undefined,
      })
      push(t('inventory.itemAdded'), 'success')
      setForm(EMPTY)
      onAdded?.(item)
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
      push(getErrorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('inventory.addItem')} wide>
      {error && <p className="text-sm text-danger mb-3">{error}</p>}
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label={t('inventory.itemName')} required><Input required value={form.itemName} onChange={e => set('itemName', e.target.value)} placeholder="e.g. IV Stand" /></Field>
          <Field label={t('common.category')}><Input value={form.category} onChange={e => set('category', e.target.value)} placeholder="e.g. Ward Equipment" /></Field>
          <Field label="Item Type">
            <Select value={form.itemType} onChange={e => set('itemType', e.target.value)}>
              {ITEM_TYPES.map(t2 => <option key={t2}>{t2}</option>)}
            </Select>
          </Field>
          <Field label={t('inventory.quantity')}><Input type="number" min={0} value={form.quantity} onChange={e => set('quantity', e.target.value)} placeholder="0" /></Field>
          <Field label={t('inventory.unit')}><Input value={form.unit} onChange={e => set('unit', e.target.value)} placeholder="e.g. piece, box" /></Field>
          <Field label={t('common.location')}><Input value={form.location} onChange={e => set('location', e.target.value)} placeholder="e.g. Ward Storage" /></Field>
          <Field label={t('common.department')}><Input value={form.department} onChange={e => set('department', e.target.value)} placeholder="e.g. Nursing" /></Field>
          <Field label={t('common.condition')}>
            <Select value={form.condition} onChange={e => set('condition', e.target.value)}>
              {CONDITIONS.map(c => <option key={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label={t('common.supplier')}><Input value={form.supplier} onChange={e => set('supplier', e.target.value)} /></Field>
          <Field label={t('inventory.purchaseDate')}><Input type="date" value={form.purchaseDate} onChange={e => set('purchaseDate', e.target.value)} /></Field>
          <Field label="Minimum Stock"><Input type="number" min={0} value={form.minimumStock} onChange={e => set('minimumStock', e.target.value)} placeholder="e.g. 5" /></Field>
        </div>
        <Field label={t('common.notes')}><Textarea rows={2} value={form.notes} onChange={e => set('notes', e.target.value)} /></Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" disabled={saving}>{t('inventory.addItem')}</Button>
        </div>
      </form>
    </Modal>
  )
}
