import React, { useState } from 'react'
import { useActions } from '../demo/store/actions.js'
import { useToast } from './Toast.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Select, Textarea, Button } from './FormField.jsx'
import { ASSET_CATEGORIES, ASSET_CONDITIONS, ASSET_UNITS } from '../demo/data/hospitalInventory.js'
import { todayISO } from '../utils/dates.js'

const EMPTY = {
  name: '', category: ASSET_CATEGORIES[0], quantity: '', unit: ASSET_UNITS[0],
  location: '', department: '', condition: ASSET_CONDITIONS[1], supplier: '',
  purchaseDate: todayISO(), minStock: '', notes: '',
}

// New hospital ASSET intake — deliberately separate from pharmacy medicine
// stock. See blueprint §4.
export default function AddHospitalItemModal({ open, onClose }) {
  const { addHospitalItem } = useActions()
  const { push } = useToast()
  const { t } = useTranslation()
  const [form, setForm] = useState(EMPTY)

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  function handleSubmit(e) {
    e.preventDefault()
    if (!form.name || !form.quantity) return
    addHospitalItem({
      ...form,
      name: form.name.trim(),
      quantity: Number(form.quantity),
      minStock: Number(form.minStock) || 0,
    })
    push(t('inventory.itemAdded'), 'success')
    setForm(EMPTY)
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={t('inventory.addItem')} wide>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label={t('inventory.itemName')} required><Input required value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. IV Stand" /></Field>
          <Field label={t('common.category')}>
            <Select value={form.category} onChange={e => set('category', e.target.value)}>
              {ASSET_CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label={t('inventory.quantity')} required><Input type="number" min={1} required value={form.quantity} onChange={e => set('quantity', e.target.value)} /></Field>
          <Field label={t('inventory.unit')}>
            <Select value={form.unit} onChange={e => set('unit', e.target.value)}>
              {ASSET_UNITS.map(u => <option key={u}>{u}</option>)}
            </Select>
          </Field>
          <Field label={t('common.location')}><Input value={form.location} onChange={e => set('location', e.target.value)} placeholder="e.g. Ward Storage" /></Field>
          <Field label={t('common.department')}><Input value={form.department} onChange={e => set('department', e.target.value)} placeholder="e.g. Nursing" /></Field>
          <Field label={t('common.condition')}>
            <Select value={form.condition} onChange={e => set('condition', e.target.value)}>
              {ASSET_CONDITIONS.map(c => <option key={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label={t('common.supplier')}><Input value={form.supplier} onChange={e => set('supplier', e.target.value)} /></Field>
          <Field label={t('inventory.purchaseDate')}><Input type="date" value={form.purchaseDate} onChange={e => set('purchaseDate', e.target.value)} /></Field>
          <Field label="Minimum Stock"><Input type="number" min={0} value={form.minStock} onChange={e => set('minStock', e.target.value)} placeholder="e.g. 5" /></Field>
        </div>
        <Field label={t('common.notes')}><Textarea rows={2} value={form.notes} onChange={e => set('notes', e.target.value)} /></Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit">{t('inventory.addItem')}</Button>
        </div>
      </form>
    </Modal>
  )
}
