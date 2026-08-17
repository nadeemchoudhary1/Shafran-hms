import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'

const APPT_STARTED = ['Arrived', 'Waiting', 'In Consultation']
const APPT_PENDING = ['Requested', 'Confirmed']

function medicationStatus(state, patient) {
  const appts = state.appointments.filter(a => a.patientId === patient.id)
    .sort((a, b) => new Date(b.scheduledAt || b.date) - new Date(a.scheduledAt || a.date))
  const latestAppt = appts[0]
  if (!latestAppt) return { label: 'Appointment Pending', appt: null, doctor: null, rx: null }
  if (APPT_PENDING.includes(latestAppt.status)) return { label: 'Appointment Pending', appt: latestAppt }
  if (APPT_STARTED.includes(latestAppt.status)) return { label: 'Appointment Started', appt: latestAppt }

  const rx = state.prescriptions.filter(p => p.patientId === patient.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0]
  if (!rx || !rx.notifiedPharmacy) return { label: 'Prescription Pending', appt: latestAppt, rx }
  if (rx.status === 'Pending') return { label: 'Prescription Ready', appt: latestAppt, rx }
  if (rx.status === 'Partially Issued') return { label: 'Medication Pending', appt: latestAppt, rx }
  if (rx.status === 'Issued') return { label: 'Medication Issued', appt: latestAppt, rx }
  return { label: 'Appointment Pending', appt: latestAppt, rx }
}

// Restricted, medication-focused patient list — see blueprint §25/§26.
// Pharmacist sees only what's needed to run the medication workflow, not the
// full clinical chart (no doctor notes, no unrelated history).
export default function PharmacyPatients() {
  const { state } = useActions()
  const navigate = useNavigate()
  const [q, setQ] = useState('')

  const filtered = state.patients.filter(p =>
    !q.trim() || p.name.toLowerCase().includes(q.toLowerCase()) || p.id.toLowerCase().includes(q.toLowerCase()))

  const rows = filtered.map(p => ({ ...p, ms: medicationStatus(state, p) }))

  return (
    <Layout title="Patients">
      <div className="flex flex-col gap-4">
        <p className="text-xs text-muted bg-base/60 border border-borderc rounded-lg px-3 py-2">
          Restricted view — medication-relevant information only. Doctor notes, unrelated history and hospital-wide admin data are not shown here.
        </p>
        <SearchInput value={q} onChange={setQ} placeholder="Search by name or MRN…" />
        <DataTable
          emptyTitle="No patients found"
          columns={[
            { key: 'id', label: 'MRN', render: r => <span className="font-mono text-xs">{r.id}</span> },
            { key: 'name', label: 'Patient' },
            { key: 'age', label: 'Age' },
            { key: 'appointment', label: 'Appointment', render: r => r.ms.appt ? <Badge status={r.ms.appt.status} /> : <span className="text-muted">—</span> },
            { key: 'doctor', label: 'Doctor', render: r => state.doctors.find(d => d.id === r.doctorId)?.name || '—' },
            { key: 'prescription', label: 'Prescription', render: r => r.ms.rx ? <Badge status={r.ms.rx.status} /> : <span className="text-muted">—</span> },
            { key: 'status', label: 'Medication Status', render: r => <Badge tone={r.ms.label === 'Medication Issued' ? 'success' : r.ms.label.startsWith('Medication') || r.ms.label.startsWith('Prescription Ready') ? 'warning' : 'neutral'}>{r.ms.label}</Badge> },
          ]}
          rows={rows}
          onRowClick={r => r.ms.rx && navigate(`/pharmacy/prescriptions/${r.ms.rx.id}`)}
        />
      </div>
    </Layout>
  )
}
