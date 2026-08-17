import React, { useState } from 'react'
import Layout from '../../components/Layout.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import { useActions } from '../../demo/store/actions.js'

const STAGES = [
  { key: 'registration', label: 'Registration' },
  { key: 'appointment', label: 'Appointment' },
  { key: 'arrived', label: 'Arrived' },
  { key: 'consultation', label: 'Consultation' },
  { key: 'labOrder', label: 'Lab Order' },
  { key: 'labReport', label: 'Lab Report' },
  { key: 'prescription', label: 'Prescription' },
  { key: 'pharmacy', label: 'Pharmacy' },
  { key: 'billing', label: 'Billing' },
  { key: 'followUp', label: 'Follow-up' },
]

export default function AdminWorkflow() {
  const { state } = useActions()
  const [q, setQ] = useState('')

  const patients = state.patients.filter(p => !q.trim() || p.name.toLowerCase().includes(q.toLowerCase()) || p.id.toLowerCase().includes(q.toLowerCase()))

  function stageStatus(patient) {
    const appts = state.appointments.filter(a => a.patientId === patient.id)
    const consults = state.consultations.filter(c => c.patientId === patient.id)
    const labOrders = state.labOrders.filter(o => o.patientId === patient.id)
    const labReports = state.labReports.filter(r => r.patientId === patient.id)
    const rx = state.prescriptions.filter(p => p.patientId === patient.id)
    const issues = state.medicineIssues.filter(i => i.patientId === patient.id)
    return {
      registration: true,
      appointment: appts.length > 0,
      arrived: appts.some(a => ['Arrived', 'Waiting', 'In Consultation', 'Completed'].includes(a.status)),
      consultation: consults.some(c => c.status === 'Completed'),
      labOrder: labOrders.length > 0,
      labReport: labReports.some(r => r.status === 'Verified'),
      prescription: rx.length > 0,
      pharmacy: issues.length > 0,
      billing: false,
      followUp: consults.some(c => c.followUpDate),
    }
  }

  return (
    <Layout title="Patient Journeys">
      <div className="flex flex-col gap-5">
        <SearchInput value={q} onChange={setQ} placeholder="Search by name or MRN…" />
        <div className="flex flex-col gap-4">
          {patients.map(p => {
            const status = stageStatus(p)
            return (
              <div key={p.id} className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="font-display font-semibold text-ink">{p.name}</p>
                    <p className="text-xs text-muted font-mono">{p.id}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {STAGES.map(s => (
                    <span
                      key={s.key}
                      className={
                        "text-xs font-medium px-2.5 py-1.5 rounded-full border " +
                        (status[s.key] ? 'border-success/30 bg-success-tint text-success' : 'border-borderc text-muted')
                      }
                    >
                      {s.label} {status[s.key] ? '✓' : '○'}
                    </span>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </Layout>
  )
}
