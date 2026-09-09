import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import StatCard from '../../components/StatCard.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import RefreshButton from '../../components/RefreshButton.jsx'
import { useActions } from '../../demo/store/actions.js'
import { inventoryStatus } from '../../demo/data/inventory.js'
import { todayISO, timeAgo } from '../../utils/dates.js'
import * as auditService from '../../api/auditService.js'
import * as userService from '../../api/userService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Step 14J — only the "Recent System Activity" section below is now
// backed by the real AuditLog API (bounded to the 8 most recent
// records). Every StatCard and the "Today's Appointments" table on
// this page remain demo-store-backed as before — out of scope for
// this step, which is Audit Logs + Admin Activity only.
export default function AdminDashboard() {
  const { t } = useTranslation()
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

  const [recentActivity, setRecentActivity] = useState([])
  const [actorById, setActorById] = useState({})
  const [activityLoading, setActivityLoading] = useState(true)
  const [activityError, setActivityError] = useState(null)

  // Exactly the one real-backend section on this page — Recent System
  // Activity (AuditLog). Every StatCard and the Today's Appointments
  // table are demo-store-backed (out of scope for this rollout — see the
  // file-top comment), so Refresh only ever re-fetches this section.
  const fetchActivity = useCallback(async () => {
    const { items } = await auditService.listAuditLogs({ limit: 8 })
    setRecentActivity(items)
    const uniqueActorIds = [...new Set(items.map(a => a.actorUserId).filter(Boolean))]
    if (uniqueActorIds.length) {
      const actors = await Promise.all(uniqueActorIds.map(uid => userService.getUser(uid).catch(() => null)))
      setActorById(prev => ({ ...prev, ...Object.fromEntries(uniqueActorIds.map((uid, i) => [uid, actors[i]])) }))
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function loadActivity() {
      setActivityLoading(true)
      setActivityError(null)
      try {
        await fetchActivity()
      } catch (err) {
        if (!cancelled) setActivityError(getErrorMessage(err))
      } finally {
        if (!cancelled) setActivityLoading(false)
      }
    }
    loadActivity()
    return () => { cancelled = true }
  }, [fetchActivity])

  return (
    <Layout title={t('pageTitles.hospitalOverview')}>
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
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-base font-semibold text-ink">Recent System Activity</h2>
              <RefreshButton onRefresh={fetchActivity} />
            </div>
            <div className="bg-surface border border-borderc rounded-xl shadow-card divide-y divide-borderc">
              {activityLoading && <p className="text-sm text-muted text-center py-6">{t('common.loading')}</p>}
              {activityError && (
                <div className="text-center py-6 px-4">
                  <p className="text-sm text-danger">{activityError}</p>
                </div>
              )}
              {!activityLoading && !activityError && recentActivity.length === 0 && (
                <p className="text-sm text-muted text-center py-6">No recent activity.</p>
              )}
              {!activityLoading && !activityError && recentActivity.map(a => (
                <div key={a._id} className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="text-ink truncate">{a.action} {a.resourceId && <span className="text-muted font-mono text-xs">· {a.resourceId}</span>}</p>
                    <p className="text-xs text-muted">by {actorById[a.actorUserId]?.name || (a.actorUserId ? '—' : 'System')}</p>
                  </div>
                  <span className="text-xs text-muted shrink-0 font-mono">{timeAgo(a.timestamp)}</span>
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
