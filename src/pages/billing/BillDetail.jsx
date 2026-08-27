import React, { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import BillingLayout from '../../components/BillingLayout.jsx'
import Badge from '../../components/Badge.jsx'
import { Field, Input, Select, Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useToast } from '../../components/Toast.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate, formatDateTime } from '../../utils/dates.js'

const METHODS = ['Cash', 'Card', 'Insurance', 'Mobile Wallet']

export default function BillingBillDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { state, recordPayment } = useActions()
  const { push } = useToast()
  const { t } = useTranslation()

  const bill = state.bills.find(b => b.id === id)
  const patient = bill && state.patients.find(p => p.id === bill.patientId)
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState(METHODS[0])

  if (!bill || !patient) {
    return <BillingLayout title="Invoice not found"><p className="text-sm text-muted">Invoice not found.</p></BillingLayout>
  }

  const payments = state.payments.filter(p => p.billId === bill.id).sort((a, b) => new Date(b.recordedAt) - new Date(a.recordedAt))

  function handlePayment(e) {
    e.preventDefault()
    const amt = Number(amount)
    if (!amt || amt <= 0) return
    recordPayment(bill.id, amt, method)
    push(t('billing.paymentRecorded'), 'success')
    setAmount('')
  }

  return (
    <BillingLayout title={`${t('billing.invoice')} ${bill.id}`}>
      <Button variant="ghost" onClick={() => navigate('/billing/bills')} className="mb-4 !px-0">← {t('common.back')}</Button>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 flex flex-col gap-5">
          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="font-display font-semibold text-ink">{patient.name}</p>
                <p className="text-xs text-muted font-mono">{patient.id} · {formatDate(bill.createdAt)}</p>
              </div>
              <Badge status={bill.status} />
            </div>
            <table className="w-full text-sm mb-4">
              <tbody>
                {bill.items.map(item => (
                  <tr key={item.id} className="border-b border-borderc">
                    <td className="py-2">{item.description}</td>
                    <td className="py-2 text-right font-mono">${item.amount.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex flex-col gap-1.5 text-sm max-w-xs ml-auto">
              <Row label={t('billing.subtotal')} value={bill.subtotal} />
              <Row label={t('billing.discount')} value={-bill.discount} />
              <Row label={`${t('billing.taxAmount')} (${bill.taxRate}%)`} value={bill.taxAmount} />
              <Row label={t('billing.total')} value={bill.total} bold />
              <Row label={t('billing.amountPaid')} value={bill.amountPaid} />
              <Row label={t('billing.balance')} value={bill.balance} bold />
            </div>
          </div>

          {payments.length > 0 && (
            <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
              <h3 className="font-display font-semibold text-ink mb-3">{t('nav.payments')}</h3>
              <ul className="flex flex-col divide-y divide-borderc text-sm">
                {payments.map(p => (
                  <li key={p.id} className="py-2 flex items-center justify-between">
                    <span>{formatDateTime(p.recordedAt)} · {p.method}</span>
                    <span className="font-mono">${p.amount.toFixed(2)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="lg:col-span-1">
          {bill.balance > 0 ? (
            <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
              <h3 className="font-display font-semibold text-ink mb-3">{t('billing.recordPayment')}</h3>
              <form onSubmit={handlePayment} className="flex flex-col gap-3">
                <Field label={t('billing.amount')} required>
                  <Input type="number" min={0.01} max={bill.balance} step="0.01" required value={amount} onChange={e => setAmount(e.target.value)} placeholder={bill.balance.toFixed(2)} />
                </Field>
                <Field label="Method">
                  <Select value={method} onChange={e => setMethod(e.target.value)}>
                    {METHODS.map(m => <option key={m}>{m}</option>)}
                  </Select>
                </Field>
                <Button type="submit">{t('billing.recordPayment')}</Button>
              </form>
            </div>
          ) : (
            <div className="bg-success-tint border border-success/25 rounded-xl p-5 text-success text-sm font-medium">✓ Invoice fully paid.</div>
          )}
        </div>
      </div>
    </BillingLayout>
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
