import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import StatCard from '../../components/StatCard.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import RefreshButton from '../../components/RefreshButton.jsx'
import { useActions } from '../../demo/store/actions.js'
import * as ipdService from '../../api/ipdService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Step 14F — IPD section is real backend data (GET /ipd/admissions,
// status:'Active'). The OPD section and nursing Tasks section below
// stay mock: the `nursing` role holds no `appointments.view` permission
// at all (confirmed in permissionCatalog.js), so there is no authorized
// way for this role to fetch OPD/appointment data from the real
// backend — see the Step 14F report. Tasks stays out of scope for this
// step regardless.
export default function NursingDashboard() {
  const { state } = useActions()
  const { t } = useTranslation()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [admitted, setAdmitted] = useState([])
  const [patientById, setPatientById] = useState({})

  // Exactly what this dashboard's real-backend section shows — active IPD
  // admissions (+ the patient names they reference). The OPD/nursing-tasks
  // sections below stay demo-store-backed (this role has no
  // appointments.view permission — see the file-top comment), so Refresh
  // deliberately only re-fetches this authorized section, never those.
  const fetchDashboardData = useCallback(async () => {
    const { items } = await ipdService.listAdmissions({ status: 'Active', limit: 100 })
    setAdmitted(items)
    const uniqueIds = [...new Set(items.map(a => a.patientId))]
    if (uniqueIds.length) {
      const patients = await Promise.all(uniqueIds.map(pid => patientService.getPatient(pid).catch(() => null)))
      setPatientById(prev => ({ ...prev, ...Object.fromEntries(uniqueIds.map((pid, i) => [pid, patients[i]])) }))
    }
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

  const todaysAppts = state.appointments.filter(a => a.date === new Date().toISOString().slice(0, 10))
  const waiting = todaysAppts.filter(a => ['Arrived', 'Waiting'].includes(a.status))
  const inConsultation = todaysAppts.filter(a => a.status === 'In Consultation')
  const completed = todaysAppts.filter(a => a.status === 'Completed')
  const myTasks = state.tasks.filter(t2 => t2.assignedTo === 'U-NURSE-1' && t2.status !== 'Completed')

  function mockPatientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }
  function mockDoctorName(id) { return state.doctors.find(d => d.id === id)?.name || '—' }

  return (
    <Layout title={t('nav.dashboard')}>
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <StatCard label={t('opd.todaysPatients')} value={todaysAppts.length} />
          <StatCard label={t('opd.waitingPatients')} value={waiting.length} />
          <StatCard label={t('opd.inConsultation')} value={inConsultation.length} />
          <StatCard label={t('opd.completedVisits')} value={completed.length} />
          <StatCard label={t('ipd.admittedPatients')} value={admitted.length} />
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-base font-semibold text-ink">{t('opd.title')}</h2>
              <span className="text-xs text-muted">Demo data — see report</span>
            </div>
            <DataTable
              emptyTitle="No OPD patients today"
              columns={[
                { key: 'time', label: t('common.time'), render: r => <span className="font-mono">{r.time}</span> },
                { key: 'patient', label: t('common.patient'), render: r => mockPatientName(r.patientId) },
                { key: 'doctor', label: t('common.doctor'), render: r => mockDoctorName(r.doctorId) },
                { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
              ]}
              rows={todaysAppts.slice(0, 6)}
              onRowClick={() => navigate('/nursing/opd')}
            />
          </section>

          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-base font-semibold text-ink">{t('ipd.admittedPatients')}</h2>
              <RefreshButton onRefresh={fetchDashboardData} />
            </div>
            {error ? (
              <p className="text-sm text-danger">{error}</p>
            ) : (
              <DataTable
                keyField="_id"
                emptyTitle="No admitted patients"
                columns={[
                  { key: 'patient', label: t('common.patient'), render: r => patientById[r.patientId]?.name || '—' },
                  { key: 'admissionNo', label: t('ipd.admissionNo'), render: r => <span className="font-mono text-xs">{r.admissionNo}</span> },
                  { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
                ]}
                rows={loading ? [] : admitted.slice(0, 6)}
                onRowClick={r => navigate(`/nursing/ipd/${r._id}`)}
              />
            )}
          </section>
        </div>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">{t('ipd.nursingTasks')}</h2>
          <DataTable
            emptyTitle="No open tasks"
            columns={[
              { key: 'title', label: 'Task' },
              { key: 'department', label: t('common.department'), render: r => r.department || '—' },
              { key: 'priority', label: t('common.priority') },
              { key: 'dueDate', label: t('common.dueDate') },
              { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
            ]}
            rows={myTasks}
            onRowClick={() => navigate('/nursing/tasks')}
          />
        </section>
      </div>
    </Layout>
  )
}
