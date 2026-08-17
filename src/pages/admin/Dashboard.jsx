import React from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import StatCard from '../../components/StatCard.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { inventoryStatus } from '../../demo/data/inventory.js'
import { todayISO, timeAgo } from '../../utils/dates.js'

export default function AdminDashboard() {
  const { state } = useActions()
  const navigate = useNavigate()
  const today = todayISO()

  const todaysAppts = state.appointments.filter(a => a.date === today)
  const newRegistrations = state.patients.filter(p => p.registeredAt.slice(0, 10) === today)
  const activeConsults = state.appointments.filter(a => a.status === 'In Consultation')
  const pendingLab = state.labOrders.filter(o => o.status !== 'Verified')
  const pendingPharmacy = state.prescriptions.filter(p => p.status === 'Pending' || p.status === 'Partially Issued')
  const followUps = state.consultations.filter(c => c.followUpDate && c.followUpDate >= today)
  const lowStock = state.inventory.filter(i => inventoryStatus(i, today) === 'Low Stock' || inventoryStatus(i, today) === 'Expired')
  const overdueTasks = state.tasks.filter(t => t.status !== 'Completed' && new Date(t.dueDate) < new Date(today))
  const staffTasks = state.tasks.filter(t => t.status !== 'Completed')

  const recentActivity = [...state.auditLogs].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 8)

  return (
    <Layout title="Hospital Overview">
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <StatCard label="Total Patients" value={state.patients.length} />
          <StatCard label="Today's Appointments" value={todaysAppts.length} />
          <StatCard label="New Registrations" value={newRegistrations.length} />
          <StatCard label="Active Consultations" value={activeConsults.length} />
          <StatCard label="Pending Lab" value={pendingLab.length} />
          <StatCard label="Pending Pharmacy" value={pendingPharmacy.length} />
          <StatCard label="Follow-ups Due" value={followUps.length} />
          <StatCard label="Low / Expired Stock" value={lowStock.length} tone={lowStock.length ? 'warning' : 'ink'} />
          <StatCard label="Staff Tasks Open" value={staffTasks.length} />
          <StatCard label="Overdue Tasks" value={overdueTasks.length} tone={overdueTasks.length ? 'danger' : 'ink'} />
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          <section>
            <h2 className="font-display text-base font-semibold text-ink mb-3">Recent System Activity</h2>
            <div className="bg-surface border border-borderc rounded-xl shadow-card divide-y divide-borderc">
              {recentActivity.map(a => (
                <div key={a.id} className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="text-ink truncate">{a.action} <span className="text-muted font-mono text-xs">· {a.entityId}</span></p>
                    <p className="text-xs text-muted">by {a.by}</p>
                  </div>
                  <span className="text-xs text-muted shrink-0 font-mono">{timeAgo(a.at)}</span>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-ink mb-3">Today's Appointments</h2>
            <DataTable
              emptyTitle="No appointments today"
              columns={[
                { key: 'time', label: 'Time', render: r => <span className="font-mono">{r.time}</span> },
                { key: 'patient', label: 'Patient', render: r => state.patients.find(p => p.id === r.patientId)?.name },
                { key: 'doctor', label: 'Doctor', render: r => state.doctors.find(d => d.id === r.doctorId)?.name },
                { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
              ]}
              rows={todaysAppts}
              onRowClick={r => navigate(`/admin/patients/${r.patientId}`)}
            />
          </section>
        </div>
      </div>
    </Layout>
  )
}
