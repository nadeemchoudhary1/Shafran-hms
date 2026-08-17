import React from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import StatCard from '../../components/StatCard.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { formatDate } from '../../utils/dates.js'

export default function LabDashboard() {
  const { state } = useActions()
  const navigate = useNavigate()

  // Only orders the doctor has actually sent (Demo Forward) are on the lab's radar — see blueprint §7.
  const visible = state.labOrders.filter(o => o.notifiedLab)
  const counts = {
    Pending: visible.filter(o => o.status === 'Pending').length,
    'Sample Collected': visible.filter(o => o.status === 'Sample Collected').length,
    Testing: visible.filter(o => o.status === 'Testing').length,
    'Result Entered': visible.filter(o => o.status === 'Result Entered').length,
    Verified: visible.filter(o => o.status === 'Verified').length,
  }

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }
  function doctorName(id) { return state.doctors.find(d => d.id === id)?.name || '—' }
  function patientAge(id) { return state.patients.find(p => p.id === id)?.age || '—' }

  const pending = visible.filter(o => o.status !== 'Verified').sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  return (
    <Layout title="Laboratory — Overview">
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {Object.entries(counts).map(([k, v]) => <StatCard key={k} label={k} value={v} />)}
        </div>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">Lab Orders</h2>
          <DataTable
            emptyTitle="No lab orders received yet"
            emptyDescription="Requests appear here once a doctor sends them via Demo Forward."
            columns={[
              { key: 'id', label: 'Order ID', render: r => <span className="font-mono text-xs">{r.id}</span> },
              { key: 'patient', label: 'Patient Name', render: r => patientName(r.patientId) },
              { key: 'age', label: 'Age', render: r => patientAge(r.patientId) },
              { key: 'test', label: 'Test' },
              { key: 'doctor', label: 'Doctor', render: r => doctorName(r.doctorId) },
              { key: 'date', label: 'Order Date', render: r => formatDate(r.createdAt) },
              { key: 'priority', label: 'Priority', render: r => <Badge tone={r.priority === 'STAT' ? 'danger' : r.priority === 'Urgent' ? 'warning' : 'neutral'}>{r.priority}</Badge> },
              { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
            ]}
            rows={pending}
            onRowClick={r => navigate(`/lab/orders/${r.id}`)}
          />
        </section>
      </div>
    </Layout>
  )
}
