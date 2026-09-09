import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import StatCard from '../../components/StatCard.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import Modal from '../../components/Modal.jsx'
import PatientSearchOrRegister from '../../components/PatientSearchOrRegister.jsx'
import { Button } from '../../components/FormField.jsx'
import RefreshButton from '../../components/RefreshButton.jsx'
import * as appointmentService from '../../api/appointmentService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { todayISO, formatDate } from '../../utils/dates.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Step 16 production-acceptance audit — this page was still reading the
// mock demo store (state.appointments/state.patients), so it always
// showed fabricated stats/rows to reception staff in production. Now
// wired to the same real appointmentService/patientService already used
// by the sibling Appointments.jsx/PatientList.jsx pages.
export default function ReceptionDashboard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [registerOpen, setRegisterOpen] = useState(false)
  const today = todayISO()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [todays, setTodays] = useState([])
  const [recentRegistrations, setRecentRegistrations] = useState([])

  // Exactly what this dashboard shows — today's appointments and the 5
  // most recent registrations. Shared by the initial mount and the manual
  // Refresh button.
  const fetchDashboardData = useCallback(async () => {
    const [apptResult, patientResult] = await Promise.allSettled([
      appointmentService.listAppointments({ date: today, limit: 100 }),
      patientService.listPatients({ page: 1, limit: 5 }),
    ])
    if (apptResult.status === 'fulfilled') setTodays(apptResult.value.items)
    if (patientResult.status === 'fulfilled') setRecentRegistrations(patientResult.value.items)
    const failed = [apptResult, patientResult].find(r => r.status === 'rejected')
    if (failed) throw failed.reason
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

  function handleRegistered() {
    setRegisterOpen(false)
    load()
  }

  const waiting = todays.filter(a => a.status === 'Waiting' || a.status === 'Arrived')
  const completed = todays.filter(a => a.status === 'Completed')
  const cancelled = todays.filter(a => a.status === 'Cancelled')
  const noShow = todays.filter(a => a.status === 'No-show')
  const newPatients = recentRegistrations.filter(p => p.createdAt?.slice(0, 10) === today)

  return (
    <Layout title={t('pageTitles.receptionOverview')}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">Front desk workspace for today, {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}.</p>
          <div className="flex items-center gap-2">
            <RefreshButton onRefresh={fetchDashboardData} />
            <Button onClick={() => setRegisterOpen(true)}>+ Register New Patient</Button>
          </div>
        </div>

        {error ? (
          <div className="bg-danger-tint border border-danger/25 rounded-xl p-5 text-sm text-danger flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" onClick={load}>{t('common.retry')}</Button>
          </div>
        ) : loading ? (
          <div className="bg-surface border border-borderc rounded-xl p-10 text-center text-sm text-muted">{t('common.loading')}</div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <StatCard label="Today's Appointments" value={todays.length} />
              <StatCard label="New Patients" value={newPatients.length} />
              <StatCard label="Waiting" value={waiting.length} />
              <StatCard label="Completed" value={completed.length} />
              <StatCard label="Cancelled" value={cancelled.length} />
              <StatCard label="No-shows" value={noShow.length} />
            </div>

            <section>
              <h2 className="font-display text-base font-semibold text-ink mb-3">Today's Appointments</h2>
              <DataTable
                keyField="_id"
                emptyTitle="No appointments today"
                columns={[
                  { key: 'time', label: 'Time', render: r => <span className="font-mono">{r.time}</span> },
                  { key: 'patient', label: 'Patient', render: r => r.patientId?.name || '—' },
                  { key: 'doctor', label: 'Doctor', render: r => r.doctorId?.name || '—' },
                  { key: 'department', label: 'Department', render: r => r.departmentCode || '—' },
                  { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
                ]}
                rows={todays}
                onRowClick={r => navigate(`/reception/patients/${r.patientId?._id || r.patientId}`)}
              />
            </section>

            <section>
              <h2 className="font-display text-base font-semibold text-ink mb-3">Recent Registrations</h2>
              <DataTable
                keyField="_id"
                emptyTitle="No registrations yet"
                columns={[
                  { key: 'mrn', label: 'MRN', render: r => <span className="font-mono">{r.mrn}</span> },
                  { key: 'name', label: 'Name' },
                  { key: 'departmentCode', label: 'Department', render: r => r.departmentCode || '—' },
                  { key: 'createdAt', label: 'Registered', render: r => formatDate(r.createdAt) },
                ]}
                rows={recentRegistrations}
                onRowClick={r => navigate(`/reception/patients/${r._id}`)}
              />
            </section>
          </>
        )}
      </div>

      <Modal open={registerOpen} onClose={() => setRegisterOpen(false)} title="Register New Patient" wide>
        <PatientSearchOrRegister onDone={handleRegistered} />
      </Modal>
    </Layout>
  )
}
