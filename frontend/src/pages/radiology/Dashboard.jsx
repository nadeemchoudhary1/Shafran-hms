import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import StatCard from '../../components/StatCard.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import RefreshButton from '../../components/RefreshButton.jsx'
import * as radiologyService from '../../api/radiologyService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate } from '../../utils/dates.js'

// Step 14D — real backend data only, same pattern as Laboratory's
// Dashboard: one bounded page (limit 100) of requests via the real
// endpoint (not scoped to a single doctor for the `radiology` role,
// matching the real workflow), patient names resolved per unique id.
export default function RadiologyDashboard() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [requests, setRequests] = useState([])
  const [patientById, setPatientById] = useState({})

  // Exactly what this dashboard shows — active radiology requests (+ the
  // patient names they reference). Shared by the initial mount and the
  // manual Refresh button.
  const fetchDashboardData = useCallback(async () => {
    const { items } = await radiologyService.listRadiologyRequests({ limit: 100 })
    setRequests(items)
    const uniqueIds = [...new Set(items.map(r => r.patientId))]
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

  if (loading) return <Layout title={`${t('radiology.title')} — ${t('nav.overview')}`}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={`${t('radiology.title')} — ${t('nav.overview')}`}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </Layout>
    )
  }

  const counts = {
    [t('radiology.pendingRequests')]: requests.filter(r => r.status === 'Requested').length,
    [t('radiology.scheduled')]: requests.filter(r => r.status === 'Scheduled').length,
    [t('radiology.inProgress')]: requests.filter(r => r.status === 'Imaging Complete').length,
    [t('radiology.reportPending')]: requests.filter(r => ['Report Entered', 'File Uploaded'].includes(r.status)).length,
    [t('radiology.reportCompleted')]: requests.filter(r => r.status === 'Completed').length,
  }

  const pending = requests.filter(r => !['Completed', 'Cancelled'].includes(r.status))
    .sort((a, b) => new Date(a.requestedAt) - new Date(b.requestedAt))

  return (
    <Layout title={`${t('radiology.title')} — ${t('nav.overview')}`}>
      <div className="flex flex-col gap-6">
        <div className="flex justify-end">
          <RefreshButton onRefresh={fetchDashboardData} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {Object.entries(counts).map(([k, v]) => <StatCard key={k} label={k} value={v} />)}
        </div>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">{t('nav.requests')}</h2>
          <DataTable
            keyField="_id"
            emptyTitle="No radiology requests yet"
            columns={[
              { key: 'requestNo', label: 'Request No.', render: r => <span className="font-mono text-xs">{r.requestNo}</span> },
              { key: 'patient', label: t('common.patient'), render: r => patientById[r.patientId]?.name || '—' },
              { key: 'studyName', label: t('radiology.studyType'), render: r => r.studyName },
              { key: 'date', label: t('common.date'), render: r => formatDate(r.requestedAt) },
              { key: 'priority', label: t('common.priority'), render: r => <Badge tone={r.priority === 'Urgent' ? 'warning' : 'neutral'}>{r.priority}</Badge> },
              { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
            ]}
            rows={pending}
            onRowClick={r => navigate(`/radiology/requests/${r._id}`)}
          />
        </section>
      </div>
    </Layout>
  )
}
