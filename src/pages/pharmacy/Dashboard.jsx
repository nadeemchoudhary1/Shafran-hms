import React from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import StatCard from '../../components/StatCard.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { inventoryStatus } from '../../demo/data/inventory.js'
import { todayISO, formatDate } from '../../utils/dates.js'

export default function PharmacyDashboard() {
  const { state } = useActions()
  const navigate = useNavigate()
  const today = todayISO()

  const visibleRx = state.prescriptions.filter(r => r.notifiedPharmacy)
  const pending = visibleRx.filter(r => r.status === 'Pending' || r.status === 'Partially Issued')
  const todaysIssues = state.medicineIssues.filter(i => i.issuedAt.slice(0, 10) === today)
  const invWithStatus = state.inventory.map(i => ({ ...i, computedStatus: inventoryStatus(i, today) }))
  const lowStock = invWithStatus.filter(i => i.computedStatus === 'Low Stock')
  const nearExpiry = invWithStatus.filter(i => i.computedStatus === 'Near Expiry')
  const expired = invWithStatus.filter(i => i.computedStatus === 'Expired')

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }
  function doctorName(id) { return state.doctors.find(d => d.id === id)?.name || '—' }

  return (
    <Layout title="Pharmacy — Overview">
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <StatCard label="Pending Prescriptions" value={pending.length} />
          <StatCard label="Today's Issues" value={todaysIssues.length} />
          <StatCard label="Low Stock" value={lowStock.length} tone={lowStock.length ? 'warning' : 'ink'} />
          <StatCard label="Near Expiry" value={nearExpiry.length} tone={nearExpiry.length ? 'saffron' : 'ink'} />
          <StatCard label="Expired" value={expired.length} tone={expired.length ? 'danger' : 'ink'} />
        </div>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">Pending Prescriptions</h2>
          <DataTable
            emptyTitle="No prescriptions received yet"
            emptyDescription="Requests appear here once a doctor sends them via Demo Forward."
            columns={[
              { key: 'id', label: 'Rx ID', render: r => <span className="font-mono text-xs">{r.id}</span> },
              { key: 'patient', label: 'Patient', render: r => patientName(r.patientId) },
              { key: 'doctor', label: 'Doctor', render: r => doctorName(r.doctorId) },
              { key: 'medicines', label: 'Medicines', render: r => r.medicines.map(m => m.name).join(', ') },
              { key: 'date', label: 'Date', render: r => formatDate(r.createdAt) },
              { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
            ]}
            rows={pending}
            onRowClick={r => navigate(`/pharmacy/prescriptions/${r.id}`)}
          />
        </section>
      </div>
    </Layout>
  )
}
