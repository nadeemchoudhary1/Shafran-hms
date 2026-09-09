import React, { useCallback, useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import { Field, Input, Select, Textarea, Button } from '../../components/FormField.jsx'
import * as labService from '../../api/labService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useToast } from '../../components/Toast.jsx'
import { formatDate, formatDateTime } from '../../utils/dates.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { translateGender, translatePriority } from '../../utils/enumLabels.js'

const STAGES = ['Pending', 'Sample Collected', 'Testing', 'Result Entered', 'Report Ready']
const ABNORMAL_FLAGS = ['Normal', 'Low', 'High', 'Abnormal']

// Step 14D — real backend workflow only, driven entirely by
// labOrderService.js's own state machine (labStatus.js): Pending →
// (collectSample) Sample Collected → (generic status → Testing) Testing
// → (enterResults) Result Entered → (verify) Report Ready. The backend
// jumps straight from Result Entered to Report Ready — there is no
// separate reachable "Verified" stage in this flow (see labStatus.js's
// GENERIC_STATUS_TRANSITIONS comment), so the 5-stage bar below matches
// what's actually reachable, not the full LAB_ORDER_STATUSES enum.
export default function LabOrderDetail() {
  const { t } = useTranslation()
  const { orderId } = useParams()
  const navigate = useNavigate()
  const { push } = useToast()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [order, setOrder] = useState(null)
  const [patient, setPatient] = useState(null)
  const [busy, setBusy] = useState(false)

  const [sampleForm, setSampleForm] = useState({ sampleType: '', remarks: '' })
  const [resultForm, setResultForm] = useState([])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const o = await labService.getLabOrder(orderId)
      setOrder(o)
      setPatient(await patientService.getPatient(o.patientId))
      setResultForm(o.tests.map(t => ({
        name: t.name,
        resultValue: t.resultValue || '',
        unit: t.unit || '',
        referenceRange: t.referenceRange || '',
        abnormalFlag: t.abnormalFlag || '',
        remarks: t.remarks || '',
      })))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [orderId])

  useEffect(() => { load() }, [load])

  if (loading) return <Layout title={t('pageTitles.labOrder')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('pageTitles.labOrder')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('common.retry')}</Button>
      </Layout>
    )
  }
  if (!order || !patient) {
    return <Layout title={t('pageTitles.orderNotFound')}><p className="text-sm text-muted">Lab order not found.</p></Layout>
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

  function handleCollectSample(e) {
    e.preventDefault()
    if (!sampleForm.sampleType.trim()) return
    runAction(async () => {
      await labService.collectSample(order._id, sampleForm)
      push(t('lab.sampleCollected'), 'success')
    })
  }

  function handleStartTesting() {
    runAction(async () => {
      await labService.updateLabOrderStatus(order._id, 'Testing')
      push(t('lab.orderMarkedTesting'), 'success')
    })
  }

  function handleSubmitResults(e) {
    e.preventDefault()
    runAction(async () => {
      await labService.enterLabResults(order._id, resultForm.map(r => ({ ...r, abnormalFlag: r.abnormalFlag || undefined })))
      push(t('lab.resultsEntered'), 'success')
    })
  }

  function handleVerify() {
    if (!window.confirm(t('lab.confirmVerifyReport'))) return
    runAction(async () => {
      await labService.verifyLabOrder(order._id)
      push(t('lab.reportVerified'), 'success')
    })
  }

  function handleCancel() {
    if (!window.confirm(t('lab.confirmCancelOrder'))) return
    runAction(async () => {
      await labService.updateLabOrderStatus(order._id, 'Cancelled')
      push(t('lab.orderCancelled'), 'success')
    })
  }

  function setResultField(name, key, value) {
    setResultForm(f => f.map(r => r.name === name ? { ...r, [key]: value } : r))
  }

  const stageIndex = STAGES.indexOf(order.status)

  return (
    <Layout title={`Lab Order — ${order.tests.map(t => t.name).join(', ')}`}>
      <Button variant="ghost" onClick={() => navigate('/lab/orders')} className="mb-4 !px-0">← Back to Lab Orders</Button>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-1 flex flex-col gap-5">
          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <h3 className="font-display font-semibold text-ink mb-3">Patient</h3>
            <dl className="flex flex-col gap-2.5 text-sm">
              <Row label="Name" value={patient.name} />
              <Row label="MRN" value={patient.mrn} mono />
              <Row label="Age / Gender" value={`${patient.age ?? '—'} · ${translateGender(t, patient.gender)}`} />
            </dl>
            <p className="text-xs text-muted mt-3 pt-3 border-t border-borderc">Only information needed for laboratory work is shown here.</p>
          </div>

          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <h3 className="font-display font-semibold text-ink mb-3">Order</h3>
            <dl className="flex flex-col gap-2.5 text-sm">
              <Row label="Order No." value={order.orderNo} mono />
              <Row label="Tests" value={order.tests.map(t => t.name).join(', ')} />
              <Row label={t('common.priority')} value={translatePriority(t, order.priority)} />
              <Row label="Ordered" value={formatDateTime(order.orderedAt)} />
              <Row label="Clinical Indication" value={order.clinicalIndication || '—'} />
              <div className="flex items-center justify-between pt-1"><span className="text-xs text-muted uppercase tracking-wide">Status</span><Badge status={order.status} /></div>
            </dl>
          </div>
        </div>

        <div className="lg:col-span-2 flex flex-col gap-5">
          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <h3 className="font-display font-semibold text-ink mb-4">Workflow</h3>
            <div className="flex items-center gap-2 flex-wrap mb-4 text-xs font-medium">
              {STAGES.map((s, i) => (
                <React.Fragment key={s}>
                  {i > 0 && <span className="text-muted">→</span>}
                  <span className={
                    "px-2.5 py-1 rounded-full border " +
                    (order.status === s ? 'border-saffron bg-saffron-tint text-saffron-dark' :
                     stageIndex > i ? 'border-success/30 bg-success-tint text-success' : 'border-borderc text-muted')
                  }>{s}</span>
                </React.Fragment>
              ))}
            </div>

            {order.status === 'Pending' && (
              <form onSubmit={handleCollectSample} className="flex flex-col gap-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <Field label="Sample Type" required><Input required value={sampleForm.sampleType} onChange={e => setSampleForm(f => ({ ...f, sampleType: e.target.value }))} placeholder="e.g. Blood, Urine" /></Field>
                  <Field label="Remarks"><Input value={sampleForm.remarks} onChange={e => setSampleForm(f => ({ ...f, remarks: e.target.value }))} /></Field>
                </div>
                <Button type="submit" disabled={busy} className="self-start">Collect Sample</Button>
              </form>
            )}
            {order.status === 'Sample Collected' && (
              <Button disabled={busy} onClick={handleStartTesting}>Start Testing</Button>
            )}
            {order.status === 'Report Ready' && <p className="text-sm text-success font-medium">✓ Report verified and released to Doctor and Patient.</p>}
            {order.status === 'Cancelled' && <p className="text-sm text-danger font-medium">This order was cancelled.</p>}

            {['Pending', 'Sample Collected', 'Testing'].includes(order.status) && (
              <Button variant="ghost" disabled={busy} onClick={handleCancel} className="!text-danger mt-2 self-start">Cancel Order</Button>
            )}
          </div>

          {(order.status === 'Testing' || order.status === 'Result Entered' || order.status === 'Report Ready') && (
            <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
              <h3 className="font-display font-semibold text-ink mb-4">Lab Report</h3>
              <form onSubmit={handleSubmitResults} className="flex flex-col gap-5">
                {resultForm.map(r => (
                  <div key={r.name} className="border border-borderc rounded-lg p-4 flex flex-col gap-3">
                    <p className="text-sm font-semibold text-ink">{r.name}</p>
                    <Field label="Result" required><Textarea rows={2} required value={r.resultValue} onChange={e => setResultField(r.name, 'resultValue', e.target.value)} disabled={order.status === 'Report Ready'} placeholder="e.g. Hb 10.8 g/dL" /></Field>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <Field label="Unit"><Input value={r.unit} onChange={e => setResultField(r.name, 'unit', e.target.value)} disabled={order.status === 'Report Ready'} placeholder="e.g. g/dL" /></Field>
                      <Field label="Reference Range"><Input value={r.referenceRange} onChange={e => setResultField(r.name, 'referenceRange', e.target.value)} disabled={order.status === 'Report Ready'} placeholder="e.g. 12–16 g/dL" /></Field>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <Field label="Flag">
                        <Select value={r.abnormalFlag} onChange={e => setResultField(r.name, 'abnormalFlag', e.target.value)} disabled={order.status === 'Report Ready'}>
                          <option value="">—</option>
                          {ABNORMAL_FLAGS.map(f => <option key={f} value={f}>{f}</option>)}
                        </Select>
                      </Field>
                      <Field label="Remarks"><Input value={r.remarks} onChange={e => setResultField(r.name, 'remarks', e.target.value)} disabled={order.status === 'Report Ready'} /></Field>
                    </div>
                  </div>
                ))}
                {order.status !== 'Report Ready' && (
                  <div className="flex justify-end gap-2 pt-1">
                    <Button type="submit" variant="secondary" disabled={busy}>Save Result{resultForm.length > 1 ? 's' : ''}</Button>
                    {order.status === 'Result Entered' && <Button type="button" disabled={busy} onClick={handleVerify}>Verify Report</Button>}
                  </div>
                )}
              </form>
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
