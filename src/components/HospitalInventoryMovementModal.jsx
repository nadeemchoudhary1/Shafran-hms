import React, { useState } from 'react'
import { useActions } from '../demo/store/actions.js'
import { useToast } from './Toast.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Select, Textarea, Button } from './FormField.jsx'

const MOVEMENT_TYPES = [
  { value: 'Assigned to Department', key: 'inventory.assignDepartment' },
  { value: 'Moved', key: 'inventory.moveLocation' },
  { value: 'Marked Damaged', key: 'inventory.markDamaged' },
  { value: 'Marked Under Maintenance', key: 'inventory.markUnderMaintenance' },
  { value: 'Returned', key: 'inventory.returnItem' },
  { value: 'Retired', key: 'inventory.retireItem' },
]

// Movement/transaction actions on a hospital asset — see blueprint §4.
export default function HospitalInventoryMovementModal({ open, onClose, item }) {
  const { hospitalInventoryMovement } = useActions()
  const { push } = useToast()
  const { t } = useTranslation()
  const [type, setType] = useState(MOVEMENT_TYPES[0].value)
  const [quantity, setQuantity] = useState(1)
  const [location, setLocation] = useState('')
  const [department, setDepartment] = useState('')
  const [notes, setNotes] = useState('')

  if (!item) return null

  function handleSubmit(e) {
    e.preventDefault()
    hospitalInventoryMovement(item.id, type, quantity, { location, department, notes })
    push(`${item.name}: ${type.toLowerCase()}.`, 'success')
    onClose()
    setQuantity(1); setLocation(''); setDepartment(''); setNotes('')
  }

  return (
    <Modal open={open} onClose={onClose} title={`${item.name} — ${t('inventory.movementHistory').split(' ')[0]}`}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label={t('inventory.transactionType')} required>
          <Select value={type} onChange={e => setType(e.target.value)}>
            {MOVEMENT_TYPES.map(m => <option key={m.value} value={m.value}>{t(m.key)}</option>)}
          </Select>
        </Field>
        {type !== 'Moved' && (
          <Field label={t('inventory.quantity')} required>
            <Input type="number" min={1} max={item.available} required value={quantity} onChange={e => setQuantity(e.target.value)} />
          </Field>
        )}
        {type === 'Assigned to Department' && (
          <Field label={t('common.department')}><Input value={department} onChange={e => setDepartment(e.target.value)} placeholder="e.g. Oncology Ward" /></Field>
        )}
        {type === 'Moved' && (
          <Field label={t('common.location')} required><Input required value={location} onChange={e => setLocation(e.target.value)} placeholder="e.g. Ward Storage" /></Field>
        )}
        <Field label={t('common.notes')}><Textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} /></Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit">{t('common.confirm')}</Button>
        </div>
      </form>
    </Modal>
  )
}
