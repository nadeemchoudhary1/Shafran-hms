import React, { useCallback, useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import BillingLayout from '../../components/BillingLayout.jsx'
import Badge from '../../components/Badge.jsx'
import { Field, Input, Select, Textarea, Button } from '../../components/FormField.jsx'
import * as billingService from '../../api/billingService.js'
import * as patientService from '../../api/patientService.js'
import * as labService from '../../api/labService.js'
import * as radiologyService from '../../api/radiologyService.js'
import * as pharmacyService from '../../api/pharmacyService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useToast } from '../../components/Toast.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate, formatDateTime } from '../../utils/dates.js'

import PrintableBill from '../../components/billing/PrintableBill.jsx'

const METHODS = ['Cash', 'Card', 'Bank Transfer', 'UPI', 'Insurance', 'Other']

// Step 14G — real backend data only. All money shown is the backend's
// own already-computed value (subtotalMinor/taxAmountMinor/totalMinor/
// balanceMinor/paidAmountMinor) — nothing here recalculates tax,
// discount or totals. Payment recording and refunds go straight to the
// atomic backend endpoints; the bill is reloaded from the server
// response afterward rather than assumed.
//
// KNOWN GAP: source-charge buttons (bill from an existing lab/radiology/
// pharmacy record) need to list that patient's records first, but the
// `billing` role holds none of lab.view/radiology.view/
// pharmacy.prescriptions.view (confirmed in permissionCatalog.js) — so
// billing staff have no way to discover which records exist to charge
// from. Each section below attempts the real list call and, on a 403,
// disables itself with the exact missing permission named rather than
// asking the user to type a raw record id blind. See the Step 14G
// report.
export default function BillingBillDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { push } = useToast()
  const { t } = useTranslation()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [bill, setBill] = useState(null)
  const [patient, setPatient] = useState(null)
  const [payments, setPayments] = useState([])
  const [busy, setBusy] = useState(false)

  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState(METHODS[0])
  const [reference, setReference] = useState('')
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')

  const [services, setServices] = useState(null)
  const [newItem, setNewItem] = useState({ serviceId: '', description: '', amount: '', quantity: 1 })

  const [labOrders, setLabOrders] = useState(null)
  const [labError, setLabError] = useState(null)
  const [radRequests, setRadRequests] = useState(null)
  const [radError, setRadError] = useState(null)
  const [issues, setIssues] = useState(null)
  const [issueError, setIssueError] = useState(null)
  const [sourcePrices, setSourcePrices] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const b = await billingService.getBill(id)
      setBill(b)
      const [p, paymentResult, serviceResult] = await Promise.all([
        patientService.getPatient(b.patientId),
        billingService.listPayments({ billId: id, limit: 100 }),
        services === null ? billingService.listServices({ isActive: true, limit: 200 }) : Promise.resolve({ items: services }),
      ])
      setPatient(p)
      setPayments(paymentResult.items)
      setServices(serviceResult.items)

      if (b.billStatus === 'Draft') {
        labService.listLabOrders({ patientId: b.patientId, status: 'Report Ready', limit: 50 })
          .then(r => setLabOrders(r.items)).catch(err => { setLabOrders([]); setLabError(getErrorMessage(err)) })
        radiologyService.listRadiologyRequests({ patientId: b.patientId, status: 'Completed', limit: 50 })
          .then(r => setRadRequests(r.items)).catch(err => { setRadRequests([]); setRadError(getErrorMessage(err)) })
        pharmacyService.listMedicineIssues({ patientId: b.patientId, limit: 50 })
          .then(r => setIssues(r.items)).catch(err => { setIssues([]); setIssueError(getErrorMessage(err)) })
      }
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => { load() }, [load])

  if (loading) return <BillingLayout title={t('pageTitles.invoice')}><p className="text-sm text-muted">{t('common.loading')}</p></BillingLayout>
  if (error) {
    return (
      <BillingLayout title={t('pageTitles.invoice')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </BillingLayout>
    )
  }
  if (!bill || !patient) {
    return <BillingLayout title={t('pageTitles.invoiceNotFound')}><p className="text-sm text-muted">Invoice not found.</p></BillingLayout>
  }

  async function runAction(fn) {
    setBusy(true)
    try {
      await fn()
      await load()
    } catch (err) {
      push(getErrorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  function handlePayment(e) {
    e.preventDefault()
    const amt = billingService.toMinor(amount)
    if (!amt || amt <= 0 || amt > bill.balanceMinor) return
    runAction(async () => {
      await billingService.recordPayment(bill._id, { amountMinor: amt, method, referenceNumber: reference.trim() || undefined })
      push(t('billing.paymentRecorded'), 'success')
      setAmount(''); setReference('')
    })
  }

  function handleIssue() {
    if (!window.confirm(t('billing.confirmIssueBill'))) return
    runAction(async () => {
      await billingService.issueBill(bill._id)
      push(t('billing.billIssued'), 'success')
    })
  }

  function handleCancel(e) {
    e.preventDefault()
    if (!cancelReason.trim()) return
    runAction(async () => {
      await billingService.cancelBill(bill._id, cancelReason.trim())
      push(t('billing.billCancelled'), 'success')
      setCancelOpen(false)
    })
  }

  function handlePrint() {
    billingService.logPrintBill(bill._id).catch(() => {})
    window.print()
  }

  function handleAddItem(e) {
    e.preventDefault()
    const svc = services?.find(s => s._id === newItem.serviceId)
    const amt = billingService.toMinor(newItem.amount)
    if (!newItem.description.trim() || !amt) return
    runAction(async () => {
      await billingService.addItem(bill._id, {
        sourceType: svc?.category || 'Other',
        serviceCode: svc?.serviceCode,
        description: newItem.description.trim(),
        quantity: Number(newItem.quantity) || 1,
        unitPriceMinor: amt,
      })
      push(t('billing.itemAdded'), 'success')
      setNewItem({ serviceId: '', description: '', amount: '', quantity: 1 })
    })
  }

  function chargeSource(fn, sourceId) {
    const priceStr = sourcePrices[sourceId]
    const amt = billingService.toMinor(priceStr)
    if (!amt) { push(t('billing.enterUnitPriceFirst'), 'error'); return }
    runAction(async () => {
      await fn(bill._id, { sourceId, description: sourceDescriptionFor(sourceId), unitPriceMinor: amt })
      push(t('billing.chargeAdded'), 'success')
    })
  }

  function sourceDescriptionFor(sourceId) {
    const lab = labOrders?.find(o => o._id === sourceId)
    if (lab) return lab.tests.map(t2 => t2.name).join(', ')
    const rad = radRequests?.find(r => r._id === sourceId)
    if (rad) return rad.studyName
    const issue = issues?.find(i => i._id === sourceId)
    if (issue) return issue.items.map(it => it.name).join(', ')
    return 'Charge'
  }

  const isDraft = bill.billStatus === 'Draft'
  const canCancel = ['Draft', 'Issued'].includes(bill.billStatus) && bill.paidAmountMinor === 0
  const canPay = bill.billStatus === 'Issued' && bill.balanceMinor > 0

  return (
    <BillingLayout title={`${t('billing.invoice')} ${bill.billNo}`}>
      <Button variant="ghost" onClick={() => navigate('/billing/bills')} className="mb-4 !px-0">← {t('common.back')}</Button>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 flex flex-col gap-5">
          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <div>
                <p className="font-display font-semibold text-ink">{patient.name}</p>
                <p className="text-xs text-muted font-mono">{patient.mrn} · {formatDate(bill.billDate)}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <Badge status={bill.billStatus} />
                <Badge status={bill.paymentStatus} />
              </div>
            </div>
            <table className="w-full text-sm mb-4">
              <tbody>
                {bill.items.map(item => (
                  <tr key={item._id} className="border-b border-borderc">
                    <td className="py-2">{item.description} <span className="text-xs text-muted">×{item.quantity}</span></td>
                    <td className="py-2 text-right font-mono">{billingService.formatMoney(item.lineTotalMinor)}</td>
                  </tr>
                ))}
                {bill.items.length === 0 && <tr><td className="py-2 text-muted text-sm">No items yet.</td></tr>}
              </tbody>
            </table>
            <div className="flex flex-col gap-1.5 text-sm max-w-xs ml-auto">
              <Row label={t('billing.subtotal')} value={bill.subtotalMinor} />
              <Row label={t('billing.discount')} value={-bill.discountAmountMinor} />
              <Row label={t('billing.taxAmount')} value={bill.taxAmountMinor} />
              <Row label={t('billing.total')} value={bill.totalMinor} bold />
              <Row label={t('billing.amountPaid')} value={bill.paidAmountMinor} />
              <Row label={t('billing.balance')} value={bill.balanceMinor} bold />
            </div>

            <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-borderc no-print">
              <Button type="button" variant="secondary" onClick={handlePrint} className="no-print">🖨 {t('billingPrint.printBill')}</Button>
              {isDraft && <Button disabled={busy || bill.items.length === 0} onClick={handleIssue}>Issue Bill</Button>}
              {canCancel && <Button variant="danger" disabled={busy} onClick={() => setCancelOpen(o => !o)}>Cancel Bill</Button>}
            </div>
            {cancelOpen && (
              <form onSubmit={handleCancel} className="flex flex-col gap-2 mt-3 pt-3 border-t border-borderc no-print">
                <Field label="Cancellation Reason" required>
                  <Textarea rows={2} required value={cancelReason} onChange={e => setCancelReason(e.target.value)} />
                </Field>
                <Button type="submit" variant="danger" disabled={busy} className="self-end">Confirm Cancel</Button>
              </form>
            )}
          </div>

          {isDraft && (
            <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card no-print">
              <h3 className="font-display font-semibold text-ink mb-3">{t('billing.addService')}</h3>
              <form onSubmit={handleAddItem} className="grid sm:grid-cols-[1fr_auto_auto_auto] gap-2 items-end">
                <Field label={t('billing.serviceDescription')}>
                  {services?.length ? (
                    <Select value={newItem.serviceId} onChange={e => {
                      const svc = services.find(s => s._id === e.target.value)
                      setNewItem(f => ({ ...f, serviceId: e.target.value, description: svc?.name || '', amount: svc ? (svc.defaultPriceMinor / 100).toFixed(2) : f.amount }))
                    }}>
                      <option value="">Select service…</option>
                      {services.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
                    </Select>
                  ) : (
                    <Input value={newItem.description} onChange={e => setNewItem(f => ({ ...f, description: e.target.value }))} placeholder="Description" />
                  )}
                </Field>
                <Field label={t('common.quantity')}><Input type="number" min={1} value={newItem.quantity} onChange={e => setNewItem(f => ({ ...f, quantity: e.target.value }))} className="!w-20" /></Field>
                <Field label={t('billing.amount')}><Input type="number" min={0} step="0.01" value={newItem.amount} onChange={e => setNewItem(f => ({ ...f, amount: e.target.value }))} className="!w-28" /></Field>
                <Button type="submit" disabled={busy}>{t('common.add')}</Button>
              </form>
            </div>
          )}

          {isDraft && (
            <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card flex flex-col gap-4 no-print">
              <h3 className="font-display font-semibold text-ink">Charge from Existing Records</h3>
              <SourceSection title={t('billing.labCharges')} items={labOrders} error={labError}
                render={o => o.tests.map(t2 => t2.name).join(', ')}
                onCharge={sourceId => chargeSource(billingService.chargeFromLab, sourceId)}
                priceFor={sourcePrices} setPriceFor={setSourcePrices} busy={busy} />
              <SourceSection title={t('billing.radiologyCharges')} items={radRequests} error={radError}
                render={r => r.studyName}
                onCharge={sourceId => chargeSource(billingService.chargeFromRadiology, sourceId)}
                priceFor={sourcePrices} setPriceFor={setSourcePrices} busy={busy} />
              <SourceSection title={t('billing.medicineCharges')} items={issues} error={issueError}
                render={i => i.items.map(it => it.name).join(', ')}
                onCharge={sourceId => chargeSource(billingService.chargeFromPharmacy, sourceId)}
                priceFor={sourcePrices} setPriceFor={setSourcePrices} busy={busy} />
            </div>
          )}

          {payments.length > 0 && (
            <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card no-print">
              <h3 className="font-display font-semibold text-ink mb-3">{t('nav.payments')}</h3>
              <ul className="flex flex-col divide-y divide-borderc text-sm">
                {payments.map(p => (
                  <li key={p._id} className="py-2 flex items-center justify-between flex-wrap gap-1">
                    <span>{formatDateTime(p.paidAt)} · {p.method} · <span className="font-mono text-xs text-muted">{p.receiptNo}</span></span>
                    <span className="flex items-center gap-2">
                      <span className="font-mono">{billingService.formatMoney(p.amountMinor)}</span>
                      {p.status !== 'Completed' && <Badge status={p.status} />}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="lg:col-span-1 no-print">
          {canPay ? (
            <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
              <h3 className="font-display font-semibold text-ink mb-3">{t('billing.recordPayment')}</h3>
              <form onSubmit={handlePayment} className="flex flex-col gap-3">
                <Field label={t('billing.amount')} required>
                  <Input type="number" min={0.01} max={billingService.fromMinor(bill.balanceMinor)} step="0.01" required value={amount} onChange={e => setAmount(e.target.value)} placeholder={billingService.fromMinor(bill.balanceMinor).toFixed(2)} />
                </Field>
                <Field label="Method">
                  <Select value={method} onChange={e => setMethod(e.target.value)}>
                    {METHODS.map(m => <option key={m}>{m}</option>)}
                  </Select>
                </Field>
                <Field label="Reference Number"><Input value={reference} onChange={e => setReference(e.target.value)} placeholder="Optional" /></Field>
                <Button type="submit" disabled={busy}>{t('billing.recordPayment')}</Button>
              </form>
            </div>
          ) : bill.paymentStatus === 'Paid' ? (
            <div className="bg-success-tint border border-success/25 rounded-xl p-5 text-success text-sm font-medium">✓ Invoice fully paid.</div>
          ) : isDraft ? (
            <div className="bg-base/60 border border-borderc rounded-xl p-5 text-sm text-muted">Issue this bill before recording a payment.</div>
          ) : null}
        </div>
      </div>
      <PrintableBill bill={bill} patient={patient} payments={payments} />
    </BillingLayout>
  )
}

function SourceSection({ title, items, error, render, onCharge, priceFor, setPriceFor, busy }) {
  if (error) return <p className="text-xs text-warning">{title}: unavailable — {error}</p>
  if (items === null) return <p className="text-xs text-muted">{title}: loading…</p>
  if (items.length === 0) return null
  return (
    <div>
      <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">{title}</p>
      <div className="flex flex-col gap-2">
        {items.map(item => (
          <div key={item._id} className="flex items-center justify-between gap-2 border border-borderc rounded-lg p-2.5 flex-wrap">
            <span className="text-sm">{render(item)}</span>
            <div className="flex items-center gap-2">
              <Input type="number" min={0} step="0.01" placeholder="Price" className="!w-24" value={priceFor[item._id] || ''} onChange={e => setPriceFor(p => ({ ...p, [item._id]: e.target.value }))} />
              <Button type="button" variant="secondary" disabled={busy} onClick={() => onCharge(item._id)}>Bill This</Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function Row({ label, value, bold }) {
  return (
    <div className={`flex items-center justify-between ${bold ? 'font-semibold text-ink pt-1.5 border-t border-borderc mt-1' : 'text-muted'}`}>
      <span>{label}</span>
      <span className="font-mono">{billingService.formatMoney(value)}</span>
    </div>
  )
}
