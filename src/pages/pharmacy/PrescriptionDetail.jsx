import React, { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import { Field, Select, Input, Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useToast } from '../../components/Toast.jsx'
import { formatDate, formatDateTime } from '../../utils/dates.js'

export default function PharmacyPrescriptionDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { state, issueMedicine } = useActions()
  const { push } = useToast()

  const rx = state.prescriptions.find(r => r.id === id)
  const patient = rx && state.patients.find(p => p.id === rx.patientId)
  const doctor = rx && state.doctors.find(d => d.id === rx.doctorId)

  const issuedSoFar = {}
  state.medicineIssues.filter(i => i.prescriptionId === id).forEach(i => {
    i.items.forEach(it => { issuedSoFar[it.medicineId] = (issuedSoFar[it.medicineId] || 0) + it.quantity })
  })

  const [selections, setSelections] = useState({})

  if (!rx || !patient) {
    return <Layout title="Prescription not found"><p className="text-sm text-muted">Prescription not found.</p></Layout>
  }

  function batchesFor(medicineId) {
    return state.inventory.filter(inv => inv.medicineId === medicineId && inv.stock > 0)
  }

  function setSel(medId, key, value) {
    setSelections(s => ({ ...s, [medId]: { ...s[medId], [key]: value } }))
  }

  function issueOne(med) {
    const sel = selections[med.medicineId] || {}
    const batch = sel.batch || batchesFor(med.medicineId)[0]?.batch
    const qty = Number(sel.quantity || med.quantity)
    if (!batch || !qty) return
    issueMedicine(rx.id, [{ medicineId: med.medicineId, name: med.name, batch, quantity: qty }])
    push(`${med.name} issued to ${patient.name}.`, 'success')
  }

  return (
    <Layout title={`Prescription — ${patient.name}`}>
      <Button variant="ghost" onClick={() => navigate('/pharmacy/prescriptions')} className="mb-4 !px-0">← Back to Prescriptions</Button>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card h-fit">
          <h3 className="font-display font-semibold text-ink mb-3">Patient</h3>
          <dl className="flex flex-col gap-2.5 text-sm">
            <Row label="Name" value={patient.name} />
            <Row label="Age" value={patient.age} />
            <Row label="MRN" value={patient.id} mono />
            <Row label="Doctor" value={doctor?.name} />
          </dl>
          <p className="text-xs text-muted mt-3 pt-3 border-t border-borderc">Restricted to medication-relevant information — see blueprint §28.</p>
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-borderc">
            <span className="text-xs text-muted uppercase tracking-wide">Status</span>
            <Badge status={rx.status} />
          </div>
        </div>

        <div className="lg:col-span-2 flex flex-col gap-4">
          {rx.medicines.map(med => {
            const already = issuedSoFar[med.medicineId] || 0
            const remaining = Math.max(0, med.quantity - already)
            const batches = batchesFor(med.medicineId)
            const sel = selections[med.medicineId] || {}
            return (
              <div key={med.id} className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-medium text-ink">{med.name}</p>
                  <Badge tone={remaining === 0 ? 'success' : 'warning'}>{remaining === 0 ? 'Fully Issued' : `${remaining} remaining`}</Badge>
                </div>
                <p className="text-sm text-muted mb-4">{med.dose} · {med.frequency} · {med.duration} · {med.instructions}</p>

                {remaining > 0 ? (
                  <div className="grid sm:grid-cols-3 gap-3 items-end">
                    <Field label="Batch">
                      <Select value={sel.batch || batches[0]?.batch || ''} onChange={e => setSel(med.medicineId, 'batch', e.target.value)}>
                        {batches.length === 0 && <option value="">No stock available</option>}
                        {batches.map(b => <option key={b.id} value={b.batch}>{b.batch} ({b.stock} in stock)</option>)}
                      </Select>
                    </Field>
                    <Field label="Quantity">
                      <Input type="number" min={1} max={remaining} value={sel.quantity ?? remaining} onChange={e => setSel(med.medicineId, 'quantity', e.target.value)} />
                    </Field>
                    <Button disabled={!batches.length} onClick={() => issueOne(med)}>Issue Medicine</Button>
                  </div>
                ) : (
                  <p className="text-sm text-success">✓ Issued in full</p>
                )}
              </div>
            )
          })}

          {state.medicineIssues.filter(i => i.prescriptionId === rx.id).length > 0 && (
            <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
              <h3 className="font-display font-semibold text-ink mb-3">Issue History</h3>
              <ul className="flex flex-col divide-y divide-borderc text-sm">
                {state.medicineIssues.filter(i => i.prescriptionId === rx.id).map(i => (
                  <li key={i.id} className="py-2.5">
                    <span className="font-mono text-xs text-muted">{formatDateTime(i.issuedAt)}</span> — {i.items.map(it => `${it.name} ×${it.quantity} (${it.batch})`).join(', ')}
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
