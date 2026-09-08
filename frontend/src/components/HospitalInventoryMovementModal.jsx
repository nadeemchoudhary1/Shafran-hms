import React, { useEffect, useState } from 'react'
import * as hospitalInventoryService from '../api/hospitalInventoryService.js'
import { getErrorMessage } from '../api/errors.js'
import { useToast } from './Toast.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Select, Textarea, Button } from './FormField.jsx'

// Every action here maps 1:1 to a real backend endpoint
// (hospitalInventoryService.js) — the bucket move (available ⇄ assigned
// ⇄ damaged ⇄ maintenance ⇄ retired) and status recalculation always
// happen atomically server-side; this form only ever sends the
// quantity/reason/notes the corresponding endpoint accepts. No personnel
// picker for "Assign" — the backend's `assignedTo` is optional and this
// UI only sets department/location, per the brief's explicit
// "do not invent a personnel assignment system" instruction.
const ACTIONS = [
  { value: 'STOCK_IN', key: 'inventory.stockIn' },
  { value: 'STOCK_OUT', key: 'inventory.stockOut' },
  { value: 'ASSIGN', key: 'inventory.assignDepartment' },
  { value: 'TRANSFER', key: 'inventory.moveLocation' },
  { value: 'RETURN', key: 'inventory.returnItem' },
  { value: 'DAMAGE', key: 'inventory.markDamaged' },
  { value: 'MAINTENANCE', key: 'inventory.markUnderMaintenance' },
  { value: 'MAINTENANCE_RETURN', key: 'inventory.returnFromMaintenance' },
  { value: 'ADJUSTMENT', key: 'inventory.adjustQuantity' },
  { value: 'RETIRE', key: 'inventory.retireItem' },
]

const BUCKET_LABELS = {
  availableQuantity: 'inventory.available',
  assignedQuantity: 'inventory.inUse',
  damagedQuantity: 'inventory.damaged',
  maintenanceQuantity: 'inventory.underMaintenance',
}

export default function HospitalInventoryMovementModal({ open, onClose, item, onDone }) {
  const { push } = useToast()
  const { t } = useTranslation()
  const [action, setAction] = useState(ACTIONS[0].value)
  const [quantity, setQuantity] = useState(1)
  const [delta, setDelta] = useState('')
  const [fromBucket, setFromBucket] = useState('availableQuantity')
  const [outcome, setOutcome] = useState('Repaired')
  const [toLocation, setToLocation] = useState('')
  const [toDepartment, setToDepartment] = useState('')
  const [reason, setReason] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!open) return
    setAction(ACTIONS[0].value)
    setQuantity(1); setDelta(''); setFromBucket('availableQuantity'); setOutcome('Repaired')
    setToLocation(''); setToDepartment(''); setReason(''); setNotes(''); setError(null)
  }, [open])

  if (!item) return null

  const damageMaintenanceBuckets = ['availableQuantity', 'assignedQuantity']
  const maintenanceSendBuckets = ['availableQuantity', 'assignedQuantity', 'damagedQuantity']
  const retireBuckets = ['availableQuantity', 'assignedQuantity', 'damagedQuantity', 'maintenanceQuantity']

  async function handleSubmit(e) {
    e.preventDefault()
    if (action === 'RETIRE' && !window.confirm('Retire this quantity? Retirement is a permanent historical state and cannot be undone.')) return
    setSaving(true)
    setError(null)
    try {
      let updated
      switch (action) {
        case 'STOCK_IN':
          updated = await hospitalInventoryService.stockIn(item._id, { quantity: Number(quantity), reason: reason || undefined, notes: notes || undefined })
          break
        case 'STOCK_OUT':
          updated = await hospitalInventoryService.stockOut(item._id, { quantity: Number(quantity), reason: reason || undefined, notes: notes || undefined })
          break
        case 'ASSIGN':
          updated = await hospitalInventoryService.assignItem(item._id, { quantity: Number(quantity), toLocation: toLocation || undefined, toDepartment: toDepartment || undefined, reason: reason || undefined, notes: notes || undefined })
          break
        case 'TRANSFER':
          updated = await hospitalInventoryService.transferItem(item._id, { toLocation: toLocation || undefined, toDepartment: toDepartment || undefined, reason: reason || undefined, notes: notes || undefined })
          break
        case 'RETURN':
          updated = await hospitalInventoryService.returnItem(item._id, { quantity: Number(quantity), reason: reason || undefined, notes: notes || undefined })
          break
        case 'DAMAGE':
          updated = await hospitalInventoryService.markDamaged(item._id, { quantity: Number(quantity), fromBucket, reason, notes: notes || undefined })
          break
        case 'MAINTENANCE':
          updated = await hospitalInventoryService.sendForMaintenance(item._id, { quantity: Number(quantity), fromBucket, reason: reason || undefined, notes: notes || undefined })
          break
        case 'MAINTENANCE_RETURN':
          updated = await hospitalInventoryService.returnFromMaintenance(item._id, { quantity: Number(quantity), outcome, reason: reason || undefined, notes: notes || undefined })
          break
        case 'ADJUSTMENT':
          updated = await hospitalInventoryService.adjustQuantity(item._id, { delta: Number(delta), reason })
          break
        case 'RETIRE':
          updated = await hospitalInventoryService.retireItem(item._id, { quantity: Number(quantity), fromBucket, reason, notes: notes || undefined })
          break
        default:
          return
      }
      push(`${item.itemName}: ${t(ACTIONS.find(a => a.value === action).key).toLowerCase()}.`, 'success')
      onDone?.(updated)
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
      push(getErrorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  const needsQuantity = !['TRANSFER', 'ADJUSTMENT'].includes(action)
  const needsBucket = ['DAMAGE', 'MAINTENANCE', 'RETIRE'].includes(action)
  const bucketOptions = action === 'DAMAGE' ? damageMaintenanceBuckets : action === 'MAINTENANCE' ? maintenanceSendBuckets : retireBuckets
  const reasonRequired = ['DAMAGE', 'ADJUSTMENT', 'RETIRE'].includes(action)

  return (
    <Modal open={open} onClose={onClose} title={`${item.itemName} — ${t('inventory.movementHistory').split(' ')[0]}`}>
      {error && <p className="text-sm text-danger mb-3">{error}</p>}
      <p className="text-xs text-muted mb-3 font-mono">
        {t('inventory.available')}: {item.availableQuantity} · {t('inventory.inUse')}: {item.assignedQuantity} · {t('inventory.damaged')}: {item.damagedQuantity} · {t('inventory.underMaintenance')}: {item.maintenanceQuantity} · {t('inventory.retired')}: {item.retiredQuantity}
      </p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label={t('inventory.transactionType')} required>
          <Select value={action} onChange={e => setAction(e.target.value)}>
            {ACTIONS.map(a => <option key={a.value} value={a.value}>{t(a.key)}</option>)}
          </Select>
        </Field>

        {needsBucket && (
          <Field label="From">
            <Select value={fromBucket} onChange={e => setFromBucket(e.target.value)}>
              {bucketOptions.map(b => <option key={b} value={b}>{t(BUCKET_LABELS[b])}</option>)}
            </Select>
          </Field>
        )}

        {needsQuantity && (
          <Field label={t('inventory.quantity')} required>
            <Input type="number" min={1} required value={quantity} onChange={e => setQuantity(e.target.value)} />
          </Field>
        )}

        {action === 'ADJUSTMENT' && (
          <Field label="Adjustment (+/-)" required hint="Positive adds to available stock, negative removes.">
            <Input type="number" required value={delta} onChange={e => setDelta(e.target.value)} placeholder="e.g. -2 or 10" />
          </Field>
        )}

        {action === 'MAINTENANCE_RETURN' && (
          <Field label="Outcome" required>
            <Select value={outcome} onChange={e => setOutcome(e.target.value)}>
              <option value="Repaired">Repaired</option>
              <option value="Damaged">Still Damaged</option>
            </Select>
          </Field>
        )}

        {action === 'ASSIGN' && (
          <Field label={t('common.department')}><Input value={toDepartment} onChange={e => setToDepartment(e.target.value)} placeholder="e.g. Oncology Ward" /></Field>
        )}
        {action === 'TRANSFER' && (
          <>
            <Field label={t('common.location')}><Input value={toLocation} onChange={e => setToLocation(e.target.value)} placeholder="e.g. Ward Storage" /></Field>
            <Field label={t('common.department')}><Input value={toDepartment} onChange={e => setToDepartment(e.target.value)} placeholder="e.g. Nursing" /></Field>
          </>
        )}

        <Field label="Reason" required={reasonRequired}>
          <Input required={reasonRequired} value={reason} onChange={e => setReason(e.target.value)} />
        </Field>
        <Field label={t('common.notes')}><Textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} /></Field>

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" disabled={saving}>{t('common.confirm')}</Button>
        </div>
      </form>
    </Modal>
  )
}
