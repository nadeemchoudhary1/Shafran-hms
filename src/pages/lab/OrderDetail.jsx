import React, { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import { Field, Input, Textarea, Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import { useToast } from '../../components/Toast.jsx'
import { formatDate, formatDateTime, todayISO } from '../../utils/dates.js'

const NEXT = { Pending: 'Sample Collected', 'Sample Collected': 'Testing', Testing: 'Result Entered' }
const ACTION_LABEL = { Pending: 'Collect Sample', 'Sample Collected': 'Start Testing', Testing: 'Enter Result' }

export default function LabOrderDetail() {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const { currentUser } = useAuth()
  const { state, updateLabOrderStatus, saveLabReport } = useActions()
  const { push } = useToast()

  const order = state.labOrders.find(o => o.id === orderId)
  const patient = order && state.patients.find(p => p.id === order.patientId)
  const doctor = order && state.doctors.find(d => d.id === order.doctorId)
  const report = order && state.labReports.find(r => r.labOrderId === order.id)

  const [form, setForm] = useState(report || {
    sampleDate: todayISO(), result: '', referenceRange: '', remarks: '',
    technician: currentUser.name, verifier: currentUser.name,
  })

  if (!order || !patient) {
    return <Layout title="Order not found"><p className="text-sm text-muted">Lab order not found.</p></Layout>
  }

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  function advanceStatus() {
    updateLabOrderStatus(order.id, NEXT[order.status])
    push(`Order marked "${NEXT[order.status]}".`, 'success')
  }

  function submitResult(verify) {
    saveLabReport({ labOrderId: order.id, patientId: patient.id, test: order.test, ...form }, verify)
    if (order.status === 'Testing') updateLabOrderStatus(order.id, verify ? 'Verified' : 'Result Entered')
    push(verify ? 'Report verified — now visible to Doctor and Patient.' : 'Result entered.', 'success')
  }

  return (
    <Layout title={`Lab Order — ${order.test}`}>
      <Button variant="ghost" onClick={() => navigate('/lab/orders')} className="mb-4 !px-0">← Back to Lab Orders</Button>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-1 flex flex-col gap-5">
          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <h3 className="font-display font-semibold text-ink mb-3">Patient</h3>
            <dl className="flex flex-col gap-2.5 text-sm">
              <Row label="Name" value={patient.name} />
              <Row label="MRN" value={patient.id} mono />
              <Row label="Age / Gender" value={`${patient.age} · ${patient.gender}`} />
              <Row label="Doctor" value={doctor?.name} />
            </dl>
            <p className="text-xs text-muted mt-3 pt-3 border-t border-borderc">Only information needed for laboratory work is shown here — see blueprint §23.</p>
          </div>

          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <h3 className="font-display font-semibold text-ink mb-3">Order</h3>
            <dl className="flex flex-col gap-2.5 text-sm">
              <Row label="Test" value={order.test} />
              <Row label="Priority" value={order.priority} />
              <Row label="Ordered" value={formatDateTime(order.createdAt)} />
              <Row label="Notes" value={order.notes || '—'} />
              <div className="flex items-center justify-between pt-1"><span className="text-xs text-muted uppercase tracking-wide">Status</span><Badge status={order.status} /></div>
            </dl>
          </div>
        </div>

        <div className="lg:col-span-2 flex flex-col gap-5">
          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <h3 className="font-display font-semibold text-ink mb-4">Workflow</h3>
            <div className="flex items-center gap-2 flex-wrap mb-4 text-xs font-medium">
              {['Pending', 'Sample Collected', 'Testing', 'Result Entered', 'Verified'].map((s, i) => (
                <React.Fragment key={s}>
                  {i > 0 && <span className="text-muted">→</span>}
                  <span className={
                    "px-2.5 py-1 rounded-full border " +
                    (order.status === s ? 'border-saffron bg-saffron-tint text-saffron-dark' :
                     ['Pending', 'Sample Collected', 'Testing', 'Result Entered', 'Verified'].indexOf(order.status) > i ? 'border-success/30 bg-success-tint text-success' : 'border-borderc text-muted')
                  }>{s}</span>
                </React.Fragment>
              ))}
            </div>
            {NEXT[order.status] && (
              <Button onClick={advanceStatus}>{ACTION_LABEL[order.status]}</Button>
            )}
            {order.status === 'Result Entered' && (
              <Button onClick={() => submitResult(true)}>Verify Report</Button>
            )}
            {order.status === 'Verified' && <p className="text-sm text-success font-medium">✓ Report verified and released to Doctor and Patient.</p>}
          </div>

          {(order.status === 'Testing' || order.status === 'Result Entered' || order.status === 'Verified') && (
            <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
              <h3 className="font-display font-semibold text-ink mb-4">Lab Report</h3>
              <form onSubmit={e => { e.preventDefault(); submitResult(order.status === 'Result Entered') }} className="flex flex-col gap-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="Test"><Input value={order.test} disabled /></Field>
                  <Field label="Sample Date" required><Input type="date" required value={form.sampleDate} onChange={e => set('sampleDate', e.target.value)} disabled={order.status === 'Verified'} /></Field>
                </div>
                <Field label="Result" required><Textarea rows={2} required value={form.result} onChange={e => set('result', e.target.value)} disabled={order.status === 'Verified'} placeholder="e.g. Hb 10.8 g/dL, WBC 5.2 x10^9/L" /></Field>
                <Field label="Reference Range"><Input value={form.referenceRange} onChange={e => set('referenceRange', e.target.value)} disabled={order.status === 'Verified'} placeholder="e.g. Hb 12–16 g/dL" /></Field>
                <Field label="Remarks"><Textarea rows={2} value={form.remarks} onChange={e => set('remarks', e.target.value)} disabled={order.status === 'Verified'} /></Field>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="Technician"><Input value={form.technician} onChange={e => set('technician', e.target.value)} disabled={order.status === 'Verified'} /></Field>
                  <Field label="Verifier"><Input value={form.verifier} onChange={e => set('verifier', e.target.value)} disabled={order.status === 'Verified'} /></Field>
                </div>
                {order.status !== 'Verified' && (
                  <div className="flex justify-end gap-2 pt-1">
                    <Button type="submit" variant="secondary">Save Result</Button>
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
