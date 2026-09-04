import React, { useEffect, useState } from 'react'
import * as billingService from '../api/billingService.js'
import * as patientService from '../api/patientService.js'
import * as visitService from '../api/visitService.js'
import { getErrorMessage } from '../api/errors.js'
import { useToast } from './Toast.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Select, Button } from './FormField.jsx'
import { formatDate } from '../utils/dates.js'

const EMPTY_LINE = () => ({ serviceId: '', description: '', amount: '', quantity: 1 })

// Step 14G — real backend bill creation via POST /billing/bills (opens
// billStatus:'Draft'). `visitId` is required and must already belong to
// the selected patient (backend-verified) — never a client-guessed
// visit. Line items are picked from the real service catalog (GET
// /billing/services); the unit price pre-fills from the catalog's
// defaultPriceMinor but stays editable, matching the backend's own
// per-item unitPriceMinor contract (it never forces the catalog price).
// All money is converted to integer minor units right before the
// request — the displayed subtotal/tax/total below is a client preview
// only; the bill's actual authoritative totals come back from the
// server response after creation.
export default function CreateInvoiceModal({ open, onClose, onCreated }) {
  const { push } = useToast()
  const { t } = useTranslation()

  const [q, setQ] = useState('')
  const [matches, setMatches] = useState([])
  const [searching, setSearching] = useState(false)
  const [patient, setPatient] = useState(null)
  const [visits, setVisits] = useState(null)
  const [visitId, setVisitId] = useState('')

  const [services, setServices] = useState(null)
  const [lines, setLines] = useState([EMPTY_LINE()])
  const [discountType, setDiscountType] = useState('None')
  const [discountValue, setDiscountValue] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!open) return
    setQ(''); setMatches([]); setPatient(null); setVisits(null); setVisitId('')
    setLines([EMPTY_LINE()]); setDiscountType('None'); setDiscountValue(''); setError(null)
    billingService.listServices({ isActive: true, limit: 200 }).then(({ items }) => setServices(items)).catch(() => setServices([]))
  }, [open])

  useEffect(() => {
    const term = q.trim()
    if (!term) { setMatches([]); return }
    setSearching(true)
    const timer = setTimeout(async () => {
      try {
        setMatches(await patientService.searchPatients(term))
      } catch {
        setMatches([])
      } finally {
        setSearching(false)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [q])

  useEffect(() => {
    if (!patient) { setVisits(null); return }
    visitService.listVisits({ patientId: patient._id, limit: 20 })
      .then(({ items }) => { setVisits(items); if (items.length) setVisitId(items[0]._id) })
      .catch(() => setVisits([]))
  }, [patient])

  function updateLine(i, key, value) {
    setLines(ls => ls.map((l, idx) => {
      if (idx !== i) return l
      if (key === 'serviceId') {
        const svc = services.find(s => s._id === value)
        return { ...l, serviceId: value, description: svc?.name || '', amount: svc ? (svc.defaultPriceMinor / 100).toFixed(2) : l.amount }
      }
      return { ...l, [key]: value }
    }))
  }
  function addLine() { setLines(ls => [...ls, EMPTY_LINE()]) }
  function removeLine(i) { setLines(ls => ls.filter((_, idx) => idx !== i)) }

  const validLines = lines.filter(l => l.description.trim() && Number(l.amount) > 0)
  const subtotal = validLines.reduce((sum, l) => sum + Number(l.amount) * (Number(l.quantity) || 1), 0)
  const discountPreview = discountType === 'Percentage' ? subtotal * (Number(discountValue) || 0) / 100 : discountType === 'Fixed' ? Number(discountValue) || 0 : 0

  async function handleSubmit(e) {
    e.preventDefault()
    if (!patient || !visitId || validLines.length === 0) return
    setSaving(true)
    setError(null)
    try {
      const bill = await billingService.createBill({
        patientId: patient._id,
        visitId,
        items: validLines.map(l => {
          const svc = services.find(s => s._id === l.serviceId)
          return {
            sourceType: svc?.category || 'Other',
            serviceCode: svc?.serviceCode,
            description: l.description.trim(),
            quantity: Number(l.quantity) || 1,
            unitPriceMinor: billingService.toMinor(l.amount),
          }
        }),
        discountType,
        discountValue: discountType === 'None' ? undefined : Number(discountValue) || 0,
      })
      push(t('billing.invoiceCreated'), 'success')
      onCreated?.(bill)
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
      push(getErrorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('billing.createInvoice')} wide>
      {error && <p className="text-sm text-danger mb-3">{error}</p>}
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label={t('common.patient')} required>
          {patient ? (
            <div className="flex items-center justify-between border border-borderc rounded-lg p-2.5">
              <span className="text-sm">{patient.name} <span className="font-mono text-xs text-muted">— {patient.mrn}</span></span>
              <button type="button" onClick={() => setPatient(null)} className="text-xs text-brand-dark hover:underline">Change</button>
            </div>
          ) : (
            <>
              <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by name, MRN or phone…" />
              {searching && <p className="text-xs text-muted mt-1">Searching…</p>}
              {matches.length > 0 && (
                <div className="mt-2 flex flex-col gap-1.5 max-h-40 overflow-y-auto">
                  {matches.map(p => (
                    <button key={p._id} type="button" onClick={() => { setPatient(p); setQ('') }}
                      className="text-left text-sm border border-borderc rounded-lg px-3 py-2 hover:border-brand">
                      {p.name} <span className="font-mono text-xs text-muted">— {p.mrn}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </Field>

        {patient && (
          <Field label="Visit" required hint={visits && !visits.length ? 'This patient has no visits yet.' : undefined}>
            <Select required disabled={!visits?.length} value={visitId} onChange={e => setVisitId(e.target.value)}>
              {visits === null && <option value="">Loading visits…</option>}
              {visits?.length === 0 && <option value="">No visits available</option>}
              {visits?.map(v => <option key={v._id} value={v._id}>Visit #{v.visitNumber} — {formatDate(v.checkedInAt || v.createdAt)} ({v.type})</option>)}
            </Select>
          </Field>
        )}

        <div className="flex flex-col gap-3">
          <p className="text-xs font-semibold text-muted uppercase tracking-wide">{t('billing.services')}</p>
          {lines.map((l, i) => (
            <div key={i} className="grid grid-cols-[1fr_auto_auto_auto] gap-2 items-end">
              <Field label={t('billing.serviceDescription')}>
                {services?.length ? (
                  <Select value={l.serviceId} onChange={e => updateLine(i, 'serviceId', e.target.value)}>
                    <option value="">{t('billing.serviceDescription')}…</option>
                    {services.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
                  </Select>
                ) : (
                  <Input value={l.description} onChange={e => updateLine(i, 'description', e.target.value)} placeholder="e.g. Consultation Charges" />
                )}
              </Field>
              <Field label={t('common.quantity')}><Input type="number" min={1} value={l.quantity} onChange={e => updateLine(i, 'quantity', e.target.value)} className="!w-20" /></Field>
              <Field label={t('billing.amount')}><Input type="number" min={0} step="0.01" value={l.amount} onChange={e => updateLine(i, 'amount', e.target.value)} className="!w-28" /></Field>
              {lines.length > 1 && (
                <button type="button" onClick={() => removeLine(i)} className="text-xs text-danger hover:underline pb-2.5">{t('common.remove')}</button>
              )}
            </div>
          ))}
          <button type="button" onClick={addLine} className="text-sm text-brand-dark font-medium self-start hover:underline">{t('billing.addService')}</button>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <Field label={t('billing.discount')}>
            <div className="flex gap-2">
              <Select value={discountType} onChange={e => setDiscountType(e.target.value)} className="!w-32">
                <option value="None">None</option>
                <option value="Fixed">Fixed</option>
                <option value="Percentage">%</option>
              </Select>
              <Input type="number" min={0} step="0.01" disabled={discountType === 'None'} value={discountValue} onChange={e => setDiscountValue(e.target.value)} />
            </div>
          </Field>
        </div>

        <div className="bg-base/60 rounded-lg p-4 flex flex-col gap-1.5 text-sm">
          <Row label={t('billing.subtotal')} value={subtotal} />
          <Row label={t('billing.discount')} value={-discountPreview} />
          <p className="text-xs text-muted">Tax, final discount and total are calculated by the server once created.</p>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" disabled={saving || !patient || !visitId || validLines.length === 0}>{t('billing.createInvoice')}</Button>
        </div>
      </form>
    </Modal>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between text-muted">
      <span>{label}</span>
      <span className="font-mono">${Number(value).toFixed(2)}</span>
    </div>
  )
}
