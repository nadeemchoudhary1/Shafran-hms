import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { formatDate } from '../../utils/dates.js'

export default function LabOrdersList() {
  const { state } = useActions()
  const navigate = useNavigate()
  const [q, setQ] = useState('')

  const visible = state.labOrders.filter(o => o.notifiedLab)
  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }
  function doctorName(id) { return state.doctors.find(d => d.id === id)?.name || '—' }

  const filtered = visible.filter(o => {
    if (!q.trim()) return true
    const term = q.toLowerCase()
    return patientName(o.patientId).toLowerCase().includes(term) || o.test.toLowerCase().includes(term) || o.patientId.toLowerCase().includes(term)
  }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  return (
    <Layout title="Lab Orders">
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by patient, MRN or test…" />
        <DataTable
          emptyTitle="No lab orders"
          columns={[
            { key: 'id', label: 'Order ID', render: r => <span className="font-mono text-xs">{r.id}</span> },
            { key: 'patient', label: 'Patient Name', render: r => patientName(r.patientId) },
            { key: 'mrn', label: 'MRN', render: r => <span className="font-mono text-xs">{r.patientId}</span> },
            { key: 'test', label: 'Test' },
            { key: 'doctor', label: 'Doctor', render: r => doctorName(r.doctorId) },
            { key: 'date', label: 'Order Date', render: r => formatDate(r.createdAt) },
            { key: 'priority', label: 'Priority', render: r => <Badge tone={r.priority === 'STAT' ? 'danger' : r.priority === 'Urgent' ? 'warning' : 'neutral'}>{r.priority}</Badge> },
            { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
          ]}
          rows={filtered}
          onRowClick={r => navigate(`/lab/orders/${r.id}`)}
        />
      </div>
    </Layout>
  )
}
