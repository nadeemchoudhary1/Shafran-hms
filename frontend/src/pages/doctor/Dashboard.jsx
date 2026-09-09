import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import StatCard from '../../components/StatCard.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import RefreshButton from '../../components/RefreshButton.jsx'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import * as appointmentService from '../../api/appointmentService.js'
import * as consultationService from '../../api/consultationService.js'
import { getErrorMessage } from '../../api/errors.js'
import { todayISO } from '../../utils/dates.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Step 14C — real backend data only. `appointmentService.listAppointments`
// auto-scopes a doctor-role caller to their own appointments server-side
// (doctorId is ignored/derived from the token) — never filtered client-
// side from a full hospital list. "Recent Patients" is derived from
// those already-scoped appointments (deduped by patient), not a second
// unscoped patient fetch, since no doctor-scoped patient list endpoint
// exists.
export default function DoctorDashboard() {
  const { t } = useTranslation()
  const { currentUser } = useAuth()
  const navigate = useNavigate()
  const today = todayISO()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [todays, setTodays] = useState([])
  const [followUpCount, setFollowUpCount] = useState(0)

  // Fetches exactly what this dashboard shows — today's appointments (for
  // the stat cards + table) and this doctor's consultations (for the
  // follow-up count) — never anything else on the app. Shared by the
  // initial mount and the manual Refresh button so there is exactly one
  // definition of "what this page needs", per the session-UX requirement
  // that a refresh action call only the specific data the screen uses.
  const fetchDashboardData = useCallback(async () => {
    // allSettled, not all — one endpoint failing must not discard the
    // other's otherwise-successful data (Part 7: "one failed widget
    // should not necessarily destroy the entire page").
    const [apptsResult, consultResult] = await Promise.allSettled([
      appointmentService.listAppointments({ date: today, limit: 100 }),
      consultationService.listConsultations({ limit: 100 }),
    ])
    if (apptsResult.status === 'fulfilled') setTodays(apptsResult.value.items || [])
    if (consultResult.status === 'fulfilled') {
      const items = consultResult.value.items || []
      setFollowUpCount(items.filter(c => c.followUpDate && c.followUpDate >= today).length)
    }
    const failed = [apptsResult, consultResult].find(r => r.status === 'rejected')
    if (failed) throw failed.reason // still surfaces via the initial-load error state / Refresh button's toast
  }, [today])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      await fetchDashboardData()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [fetchDashboardData])

  useEffect(() => { load() }, [load])

  if (loading) return <Layout title={t('pageTitles.overview')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('pageTitles.overview')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('common.retry')}</Button>
      </Layout>
    )
  }

  const sorted = [...todays].sort((a, b) => a.time.localeCompare(b.time))
  const waiting = sorted.filter(a => a.status === 'Waiting' || a.status === 'Arrived')
  const inConsult = sorted.filter(a => a.status === 'In Consultation')
  const completed = sorted.filter(a => a.status === 'Completed')

  const seen = new Set()
  const recentPatients = []
  for (const a of [...sorted].reverse()) {
    const p = a.patientId
    if (!p || typeof p !== 'object' || seen.has(p._id)) continue
    seen.add(p._id)
    recentPatients.push(p)
    if (recentPatients.length >= 5) break
  }

  return (
    <Layout title={`Dr. ${(currentUser.name || '').replace('Dr. ', '')} — Overview`}>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted">Today's schedule for {currentUser.department}.</p>
          <RefreshButton onRefresh={fetchDashboardData} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <StatCard label="Today's Appointments" value={sorted.length} />
          <StatCard label="Waiting" value={waiting.length} />
          <StatCard label="In Consultation" value={inConsult.length} />
          <StatCard label="Completed Today" value={completed.length} />
          <StatCard label="Follow-ups Due" value={followUpCount} />
        </div>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">Today's Appointments</h2>
          <DataTable
            keyField="_id"
            emptyTitle="No appointments today"
            columns={[
              { key: 'time', label: 'Time', render: r => <span className="font-mono">{r.time}</span> },
              { key: 'patient', label: 'Patient', render: r => r.patientId?.name || '—' },
              { key: 'mrn', label: 'MRN', render: r => <span className="font-mono text-xs">{r.patientId?.mrn || '—'}</span> },
              { key: 'reason', label: 'Reason', render: r => r.reason || '—' },
              { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
            ]}
            rows={sorted}
            onRowClick={r => navigate(`/doctor/patients/${r.patientId?._id}?appointmentId=${r._id}`)}
          />
        </section>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">Recent Patients</h2>
          <DataTable
            keyField="_id"
            emptyTitle="No patients yet"
            columns={[
              { key: 'mrn', label: 'MRN', render: r => <span className="font-mono">{r.mrn}</span> },
              { key: 'name', label: 'Name' },
            ]}
            rows={recentPatients}
            onRowClick={r => navigate(`/doctor/patients/${r._id}`)}
          />
        </section>
      </div>
    </Layout>
  )
}
