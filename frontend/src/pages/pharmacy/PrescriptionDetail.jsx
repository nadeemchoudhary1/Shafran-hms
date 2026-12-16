import React, { useCallback, useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import { Field, Input, Button } from '../../components/FormField.jsx'
import * as prescriptionService from '../../api/prescriptionService.js'
import * as pharmacyService from '../../api/pharmacyService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useToast } from '../../components/Toast.jsx'
import { formatDateTime } from '../../utils/dates.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

export function getMedicineId(item) {
  if (!item) return ''
  const rawId = item.medicineId ?? item._id ?? item.id ?? item
  if (typeof rawId === 'object' && rawId !== null) {
    return String(rawId._id ?? rawId.id ?? '')
  }
  return String(rawId || '')
}

// Step 14E — real backend dispensing via POST /pharmacy/issues. There is
// deliberately no batch picker: `createIssueSchema` only ever accepts
// { medicineId, quantity } — the backend allocates FEFO
// (First-Expiry-First-Out) across active, unexpired, in-stock batches
// itself (medicineIssueService.js), and can only ever decrement stock
// atomically (never negative). issuePrice/lineTotal shown in Issue
// History are the exact values the backend snapshotted at issue time —
// never recomputed from current inventory pricing.
export default function PharmacyPrescriptionDetail() {
  const { t } = useTranslation()
  const { id } = useParams()
  const navigate = useNavigate()
  const { push } = useToast()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [rx, setRx] = useState(null)
  const [patient, setPatient] = useState(null)
  const [issues, setIssues] = useState([])
  const [quantities, setQuantities] = useState({})
  const [busyMedicineId, setBusyMedicineId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const prescription = await prescriptionService.getPrescription(id)
      setRx(prescription)
      setPatient(await patientService.getPatient(prescription.patientId))
      const { items } = await pharmacyService.listMedicineIssues({ prescriptionId: id, limit: 100 })
      setIssues(items)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { load() }, [load])

  if (loading) return <Layout title={t('pageTitles.prescription')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('pageTitles.prescription')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('common.retry')}</Button>
      </Layout>
    )
  }
  if (!rx || !patient) {
    return <Layout title={t('pageTitles.prescriptionNotFound')}><p className="text-sm text-muted">Prescription not found.</p></Layout>
  }

  const dispensable = ['Finalized', 'Partially Dispensed'].includes(rx.status)

  async function issueOne(item) {
    const medId = getMedicineId(item)
    if (!medId) {
      push('Invalid medicine reference.', 'error')
      return
    }

    const remaining = Math.max(0, item.quantity - item.dispensedQuantity)
    const rawInput = quantities[medId]
    const qty = Number(rawInput ?? remaining)

    if (rawInput !== undefined && (rawInput.trim() === '' || isNaN(qty))) {
      push(t('pharmacy.invalidQuantity'), 'error')
      return
    }

    if (!Number.isInteger(qty) || qty <= 0) {
      push(t('pharmacy.quantityMustBePositive'), 'error')
      return
    }

    if (qty > remaining) {
      push(t('pharmacy.quantityExceedsRemaining'), 'error')
      return
    }

    setBusyMedicineId(medId)
    try {
      const issue = await pharmacyService.createMedicineIssue({
        prescriptionId: rx._id,
        items: [{ medicineId: medId, quantity: qty }],
      })
      const issuedForThis = issue.items.filter(i => getMedicineId(i) === medId).reduce((s, i) => s + i.issuedQuantity, 0)
      if (issuedForThis < qty) {
        push(`${item.name}: only ${issuedForThis} of ${qty} could be issued — insufficient stock.`, 'error')
      } else {
        push(`${item.name} issued to ${patient.name}.`, 'success')
      }
      setQuantities(q => {
        const copy = { ...q }
        delete copy[medId]
        return copy
      })
      await load()
    } catch (err) {
      push(getErrorMessage(err), 'error')
    } finally {
      setBusyMedicineId(null)
    }
  }

  return (
    <Layout title={`Prescription — ${patient.name}`}>
      <Button variant="ghost" onClick={() => navigate('/pharmacy/prescriptions')} className="mb-4 !px-0">← Back to Prescriptions</Button>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card h-fit">
          <h3 className="font-display font-semibold text-ink mb-3">Patient</h3>
          <dl className="flex flex-col gap-2.5 text-sm">
            <Row label="Name" value={patient.name} />
            <Row label="Age" value={patient.age ?? '—'} />
            <Row label="MRN" value={patient.mrn} mono />
          </dl>
          <p className="text-xs text-muted mt-3 pt-3 border-t border-borderc">Restricted to medication-relevant information.</p>
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-borderc">
            <span className="text-xs text-muted uppercase tracking-wide">Status</span>
            <Badge status={rx.status} />
          </div>
        </div>

        <div className="lg:col-span-2 flex flex-col gap-4">
          {!dispensable && (
            <div className="bg-warning-tint border border-warning/25 rounded-xl px-4 py-3 text-sm text-warning">
              {rx.status === 'Draft' ? 'This prescription is still a draft and is not yet available for dispensing.' :
                rx.status === 'Dispensed' ? 'This prescription has already been fully dispensed.' :
                'This prescription is cancelled and cannot be dispensed.'}
            </div>
          )}

          {rx.items.map(med => {
            const medId = getMedicineId(med)
            const remaining = Math.max(0, med.quantity - med.dispensedQuantity)
            const busy = busyMedicineId === medId
            const rawInput = quantities[medId]
            const val = rawInput ?? remaining

            return (
              <div key={med._id || medId} className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-medium text-ink">{med.name}</p>
                  <Badge tone={remaining === 0 ? 'success' : 'warning'}>{remaining === 0 ? 'Fully Issued' : `${remaining} remaining`}</Badge>
                </div>
                <p className="text-sm text-muted mb-4">{[med.dosage, med.frequency, med.duration, med.instructions].filter(Boolean).join(' · ')}</p>

                {dispensable && remaining > 0 ? (
                  <div className="grid sm:grid-cols-3 gap-3 items-end">
                    <Field label="Quantity">
                      <Input
                        type="number"
                        min={1}
                        max={remaining}
                        step={1}
                        value={val}
                        onChange={e => setQuantities(q => ({ ...q, [medId]: e.target.value }))}
                      />
                    </Field>
                    <Button disabled={busy} onClick={() => issueOne(med)}>{busy ? 'Issuing…' : 'Issue Medicine'}</Button>
                  </div>
                ) : remaining === 0 ? (
                  <p className="text-sm text-success">✓ Issued in full</p>
                ) : null}
              </div>
            )
          })}

          {issues.length > 0 && (
            <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
              <h3 className="font-display font-semibold text-ink mb-3">Issue History</h3>
              <ul className="flex flex-col divide-y divide-borderc text-sm">
                {issues.map(i => (
                  <li key={i._id} className="py-2.5">
                    <span className="font-mono text-xs text-muted">{formatDateTime(i.issuedAt)}</span> — {i.items.map(it => `${it.name} ×${it.issuedQuantity} (${it.batchNumber}) $${it.lineTotal.toFixed(2)}`).join(', ')}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </Layout>
  )
}

function Row({ label, value, mono }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-muted uppercase tracking-wide">{label}</span>
      <span className={mono ? 'font-mono text-xs' : 'text-right'}>{value}</span>
    </div>
  )
}
