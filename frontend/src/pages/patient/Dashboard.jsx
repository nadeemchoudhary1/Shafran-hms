import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import Timeline from '../../components/Timeline.jsx'
import { Button } from '../../components/FormField.jsx'
import RefreshButton from '../../components/RefreshButton.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import * as patientService from '../../api/patientService.js'
import * as appointmentService from '../../api/appointmentService.js'
import * as labService from '../../api/labService.js'
import * as prescriptionService from '../../api/prescriptionService.js'
import { getErrorMessage } from '../../api/errors.js'
import { todayISO, relativeFromNow, formatDate } from '../../utils/dates.js'

// Step 14B — real backend data only. `patient` is resolved via
// patientService.getMyProfile() (backend auto-scopes to the caller's own
// record), never via state.patients/a mock id. Notifications (the old
// "Hospital Updates" card) are explicitly out of scope for this step —
// see the Step 14B final report for that as a remaining dependency.
export default function PatientDashboard() {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [patient, setPatient] = useState(null)
  const [appointments, setAppointments] = useState([])
  const [labReportCount, setLabReportCount] = useState(0)
  const [activePrescriptionCount, setActivePrescriptionCount] = useState(0)
  const [, setTick] = useState(0)

  // Exactly what this dashboard shows — my own profile, appointments, lab
  // orders and prescriptions (every call is a "my"-scoped endpoint, so the
  // backend already guarantees this never touches another patient's
  // data). Shared by the initial mount and the manual Refresh button.
  // allSettled (Part 7) — one endpoint failing must not blank out the
  // others' otherwise-successful data.
  const fetchDashboardData = useCallback(async () => {
    const [profileResult, apptsResult, labResult, presResult] = await Promise.allSettled([
      patientService.getMyProfile(),
      appointmentService.getMyAppointments(),
      labService.listMyLabOrders(),
      prescriptionService.listMyPrescriptions(),
    ])
    if (profileResult.status === 'fulfilled') setPatient(profileResult.value)
    if (apptsResult.status === 'fulfilled') setAppointments(apptsResult.value.items || [])
    if (labResult.status === 'fulfilled') setLabReportCount(labResult.value.items?.length || 0)
    if (presResult.status === 'fulfilled') setActivePrescriptionCount(presResult.value.items?.filter(p => p.status !== 'Issued').length || 0)
    const failed = [profileResult, apptsResult, labResult, presResult].find(r => r.status === 'rejected')
    if (failed) throw failed.reason
  }, [])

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

  useEffect(() => {
    const tick = setInterval(() => setTick(v => v + 1), 30000)
    return () => clearInterval(tick)
  }, [])

  if (loading) return <Layout title={t('pageTitles.myDashboard')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('pageTitles.myDashboard')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </Layout>
    )
  }
  if (!patient) return <Layout title={t('pageTitles.myDashboard')}><p className="text-sm text-muted">{t('portal.noRecordLinked')}</p></Layout>

  const today = todayISO()
  const upcoming = appointments
    .filter(a => a.date >= today && !['Completed', 'Cancelled', 'No-show'].includes(a.status))
    .sort((a, b) => new Date(a.scheduledAt || a.date) - new Date(b.scheduledAt || b.date))[0]

  const isWaiting = upcoming && ['Arrived', 'Waiting'].includes(upcoming.status)
  const queueAhead = isWaiting
    ? appointments.filter(a => a.doctorId?._id === upcoming.doctorId?._id && a.date === upcoming.date && a.time < upcoming.time && a.status !== 'Completed').length
    : 0
  const estWait = 12 + queueAhead * 8

  const events = []
  if (patient.createdAt) events.push({ title: 'Registered at Shafran Hospital', at: patient.createdAt })
  appointments.forEach(a => events.push({
    title: `Appointment ${a.status.toLowerCase()}`,
    subtitle: `${formatDate(a.date)}${a.doctorId?.name ? ` with ${a.doctorId.name}` : ''}`,
    at: a.createdAt,
  }))
  events.sort((a, b) => new Date(b.at) - new Date(a.at))

  return (
    <Layout title={t('pageTitles.myDashboard')}>
      <div className="flex flex-col gap-6">
        <div className="flex justify-end items-center gap-2">
          <RefreshButton onRefresh={fetchDashboardData} />
          <Button onClick={() => navigate('/patient/book')}>+ Book New Appointment</Button>
        </div>

        <section className="bg-gradient-to-br from-brand-dark to-brand text-white rounded-2xl p-6 shadow-card">
          {upcoming ? (
            <>
              <p className="text-xs uppercase tracking-wide text-white/70 mb-1">Next Appointment</p>
              <p className="font-display text-xl font-semibold">{upcoming.doctorId?.name || t('portal.attendingPhysician')}{upcoming.departmentCode ? ` · ${upcoming.departmentCode}` : ''}</p>
              <p className="text-sm text-white/80 mt-1">{formatDate(upcoming.date)} at {upcoming.time}</p>
              {isWaiting ? (
                <div className="mt-4 bg-white/10 rounded-lg px-4 py-3 inline-block">
                  <p className="font-medium">Waiting for Consultation</p>
                  <p className="text-sm text-white/80">Estimated waiting time: ~{estWait} minutes</p>
                </div>
              ) : upcoming.status === 'In Consultation' ? (
                <div className="mt-4 bg-white/10 rounded-lg px-4 py-3 inline-block font-medium">Appointment Started</div>
              ) : (
                <div className="mt-4 bg-white/10 rounded-lg px-4 py-3 inline-block">
                  <p className="text-xs text-white/70">Starts</p>
                  <p className="font-display text-lg font-semibold">{relativeFromNow(upcoming.scheduledAt || `${upcoming.date}T${upcoming.time}`)}</p>
                </div>
              )}
              <div className="mt-3"><Badge status={upcoming.status} /></div>
            </>
          ) : (
            <p className="font-display text-lg font-semibold">No upcoming appointment scheduled.</p>
          )}
        </section>

        <div className="grid sm:grid-cols-2 gap-3">
          <MiniStat label="Lab Reports Ready" value={labReportCount} />
          <MiniStat label="Active Prescriptions" value={activePrescriptionCount} />
        </div>

        <section className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
          <h3 className="font-display font-semibold text-ink mb-3">Recent Activity</h3>
          <Timeline events={events.slice(0, 5)} />
        </section>
      </div>
    </Layout>
  )
}

function MiniStat({ label, value }) {
  return (
    <div className="bg-surface border border-borderc rounded-xl p-4 shadow-card text-center">
      <p className="font-display text-2xl font-semibold text-ink">{value}</p>
      <p className="text-xs text-muted mt-0.5">{label}</p>
    </div>
  )
}
