import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { formatDate } from '../../utils/dates.js'

export default function PharmacyPrescriptionsList() {
  const { state } = useActions()
  const navigate = useNavigate()
  const [q, setQ] = useState('')

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }
  function doctorName(id) { return state.doctors.find(d => d.id === id)?.name || '—' }
  function appointmentStatus(patientId) {
    const appts = state.appointments.filter(a => a.patientId === patientId).sort((a, b) => new Date(b.date) - new Date(a.date))
    return appts[0]?.status || '—'
  }

  const visible = state.prescriptions.filter(r => r.notifiedPharmacy)
  const filtered = visible.filter(r => {
    if (!q.trim()) return true
    const term = q.toLowerCase()
    return patientName(r.patientId).toLowerCase().includes(term) || r.patientId.toLowerCase().includes(term)
  }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  return (
    <Layout title="Prescriptions">
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by patient or MRN…" />
        <DataTable
          emptyTitle="No prescriptions"
          columns={[
            { key: 'patient', label: 'Patient', render: r => patientName(r.patientId) },
            { key: 'age', label: 'Age', render: r => state.patients.find(p => p.id === r.patientId)?.age },
            { key: 'appt', label: 'Appointment', render: r => <Badge status={appointmentStatus(r.patientId)} /> },
            { key: 'doctor', label: 'Doctor', render: r => doctorName(r.doctorId) },
            { key: 'medicines', label: 'Medicines', render: r => r.medicines.map(m => m.name).join(', ') },
            { key: 'status', label: 'Medication Status', render: r => <Badge status={r.status} /> },
          ]}
          rows={filtered}
          onRowClick={r => navigate(`/pharmacy/prescriptions/${r.id}`)}
        />
      </div>
    </Layout>
  )
}
