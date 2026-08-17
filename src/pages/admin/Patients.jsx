import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { formatDate } from '../../utils/dates.js'
import { buildVisits } from '../../utils/visits.js'

export default function AdminPatients() {
  const { state } = useActions()
  const navigate = useNavigate()
  const [q, setQ] = useState('')

  const filtered = state.patients.filter(p => {
    if (!q.trim()) return true
    const term = q.toLowerCase()
    return p.name.toLowerCase().includes(term) || p.id.toLowerCase().includes(term)
  })

  function currentStatus(patientId) {
    const appts = state.appointments.filter(a => a.patientId === patientId).sort((a, b) => new Date(b.date) - new Date(a.date))
    return appts[0]?.status || 'No visits'
  }

  return (
    <Layout title="Patient Database">
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by name or MRN…" />
        <DataTable
          emptyTitle="No patients found"
          columns={[
            { key: 'id', label: 'MRN', render: r => <span className="font-mono">{r.id}</span> },
            { key: 'name', label: 'Name' },
            { key: 'age', label: 'Age' },
            { key: 'gender', label: 'Gender' },
            { key: 'department', label: 'Department' },
            { key: 'doctor', label: 'Doctor', render: r => state.doctors.find(d => d.id === r.doctorId)?.name },
            { key: 'visits', label: 'Total Visits', render: r => buildVisits(state, r.id).length },
            { key: 'registeredAt', label: 'Registration Date', render: r => formatDate(r.registeredAt) },
            { key: 'currentStatus', label: 'Current Status', render: r => <Badge status={currentStatus(r.id)} /> },
          ]}
          rows={filtered}
          onRowClick={r => navigate(`/admin/patients/${r.id}`)}
        />
      </div>
    </Layout>
  )
}
