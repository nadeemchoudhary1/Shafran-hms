import React, { useMemo, useState } from 'react'
import { useActions } from '../demo/store/actions.js'
import { useToast } from './Toast.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Select, Button } from './FormField.jsx'
import { uid } from '../utils/ids.js'

const EMPTY_LINE = () => ({ id: uid(), description: '', amount: 0 })

// Dynamic subtotal → tax → total calculation — see blueprint §2. Tax is
// always its own line, never folded silently into the total.
export default function CreateInvoiceModal({ open, onClose }) {
  const { state, createBill } = useActions()
  const { push } = useToast()
  const { t } = useTranslation()
  const [patientId, setPatientId] = useState(state.patients[0]?.id || '')
  const [lines, setLines] = useState([
    { id: uid(), description: t('billing.consultationCharges'), amount: 0 },
  ])
  const [discount, setDiscount] = useState(0)
  const [taxRate, setTaxRate] = useState(5)

  const subtotal = useMemo(() => lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0), [lines])
  const discounted = Math.max(0, subtotal - (Number(discount) || 0))
  const taxAmount = Math.round(discounted * (Number(taxRate) || 0) / 100 * 100) / 100
  const total = Math.round((discounted + taxAmount) * 100) / 100

  function updateLine(id, key, value) {
    setLines(ls => ls.map(l => l.id === id ? { ...l, [key]: value } : l))
  }
  function addLine() { setLines(ls => [...ls, EMPTY_LINE()]) }
  function removeLine(id) { setLines(ls => ls.filter(l => l.id !== id)) }

  function handleSubmit(e) {
    e.preventDefault()
    if (!patientId || !lines.some(l => l.description && Number(l.amount) > 0)) return
    const visit = state.appointments.filter(a => a.patientId === patientId).sort((a, b) => new Date(b.scheduledAt || b.date) - new Date(a.scheduledAt || a.date))[0]
    createBill({
      patientId, visitId: visit?.id || null,
      items: lines.filter(l => l.description && Number(l.amount) > 0).map(l => ({ ...l, amount: Number(l.amount) })),
      subtotal, discount: Number(discount) || 0, taxRate: Number(taxRate) || 0, taxAmount, total,
    })
    push(t('billing.invoiceCreated'), 'success')
    onClose()
    setLines([{ id: uid(), description: t('billing.consultationCharges'), amount: 0 }])
    setDiscount(0)
  }

  return (
    <Modal open={open} onClose={onClose} title={t('billing.createInvoice')} wide>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label={t('common.patient')} required>
          <Select required value={patientId} onChange={e => setPatientId(e.target.value)}>
            {state.patients.map(p => <option key={p.id} value={p.id}>{p.name} — {p.id}</option>)}
          </Select>
        </Field>

        <div className="flex flex-col gap-3">
          <p className="text-xs font-semibold text-muted uppercase tracking-wide">{t('billing.services')}</p>
          {lines.map(l => (
            <div key={l.id} className="grid grid-cols-[1fr_auto_auto] gap-2 items-end">
              <Field label={t('billing.serviceDescription')}><Input value={l.description} onChange={e => updateLine(l.id, 'description', e.target.value)} placeholder="e.g. Consultation Charges" /></Field>
              <Field label={t('billing.amount')}><Input type="number" min={0} step="0.01" value={l.amount} onChange={e => updateLine(l.id, 'amount', e.target.value)} className="!w-28" /></Field>
              {lines.length > 1 && (
                <button type="button" onClick={() => removeLine(l.id)} className="text-xs text-danger hover:underline pb-2.5">{t('common.remove')}</button>
              )}
            </div>
          ))}
          <button type="button" onClick={addLine} className="text-sm text-brand-dark font-medium self-start hover:underline">{t('billing.addService')}</button>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <Field label={t('billing.discount')}><Input type="number" min={0} step="0.01" value={discount} onChange={e => setDiscount(e.target.value)} /></Field>
          <Field label={`${t('billing.taxRate')} (%)`}><Input type="number" min={0} step="0.1" value={taxRate} onChange={e => setTaxRate(e.target.value)} /></Field>
        </div>

        <div className="bg-base/60 rounded-lg p-4 flex flex-col gap-1.5 text-sm">
          <Row label={t('billing.subtotal')} value={subtotal} />
          <Row label={t('billing.discount')} value={-Number(discount) || 0} />
          <Row label={`${t('billing.taxAmount')} (${taxRate || 0}%)`} value={taxAmount} />
          <Row label={t('billing.total')} value={total} bold />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit">{t('billing.createInvoice')}</Button>
        </div>
      </form>
    </Modal>
  )
}

function Row({ label, value, bold }) {
  return (
    <div className={`flex items-center justify-between ${bold ? 'font-semibold text-ink pt-1.5 border-t border-borderc mt-1' : 'text-muted'}`}>
      <span>{label}</span>
      <span className="font-mono">${Number(value).toFixed(2)}</span>
    </div>
  )
}
