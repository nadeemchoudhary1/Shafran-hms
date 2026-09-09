import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import StatCard from '../../components/StatCard.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import RefreshButton from '../../components/RefreshButton.jsx'
import * as labService from '../../api/labService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { formatDate } from '../../utils/dates.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Step 14D — real backend data only. `listLabOrders` isn't scoped to a
// single doctor/patient for the `lab` role (any lab tech may pick up any
// pending order, matching the real workflow) — this fetches one bounded
// page (limit 100) of active orders via the real endpoint, never the
// full hospital dataset filtered in React. Patient names aren't
// returned by this endpoint (no populate option), so each unique
// patientId on the page is resolved via the same GET /patients/:id lab
// staff already have access to (patients.view).
export default function LabDashboard() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [orders, setOrders] = useState([])
  const [patientById, setPatientById] = useState({})

  // Exactly what this dashboard shows — active lab orders (+ the patient
  // names they reference). Shared by the initial mount and the manual
  // Refresh button.
  const fetchDashboardData = useCallback(async () => {
    const { items } = await labService.listLabOrders({ limit: 100 })
    setOrders(items)
    const uniqueIds = [...new Set(items.map(o => o.patientId))]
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

  if (loading) return <Layout title={t('pageTitles.laboratoryOverview')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('pageTitles.laboratoryOverview')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('common.retry')}</Button>
      </Layout>
    )
  }

  const counts = {
    Pending: orders.filter(o => o.status === 'Pending').length,
    'Sample Collected': orders.filter(o => o.status === 'Sample Collected').length,
    Testing: orders.filter(o => o.status === 'Testing').length,
    'Result Entered': orders.filter(o => o.status === 'Result Entered').length,
    'Report Ready': orders.filter(o => o.status === 'Report Ready').length,
  }

  const pending = orders.filter(o => o.status !== 'Report Ready' && o.status !== 'Cancelled')
    .sort((a, b) => new Date(a.orderedAt) - new Date(b.orderedAt))

  return (
    <Layout title={t('pageTitles.laboratoryOverview')}>
      <div className="flex flex-col gap-6">
        <div className="flex justify-end">
          <RefreshButton onRefresh={fetchDashboardData} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {Object.entries(counts).map(([k, v]) => <StatCard key={k} label={k} value={v} />)}
        </div>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">Lab Orders</h2>
          <DataTable
            keyField="_id"
            emptyTitle="No lab orders yet"
            columns={[
              { key: 'orderNo', label: 'Order No.', render: r => <span className="font-mono text-xs">{r.orderNo}</span> },
              { key: 'patient', label: 'Patient Name', render: r => patientById[r.patientId]?.name || '—' },
              { key: 'mrn', label: 'MRN', render: r => <span className="font-mono text-xs">{patientById[r.patientId]?.mrn || '—'}</span> },
              { key: 'test', label: 'Test', render: r => r.tests.map(t => t.name).join(', ') },
              { key: 'date', label: 'Order Date', render: r => formatDate(r.orderedAt) },
              { key: 'priority', label: t('common.priority'), render: r => <Badge tone={r.priority === 'STAT' ? 'danger' : r.priority === 'Urgent' ? 'warning' : 'neutral'}>{t(`priority.${r.priority}`)}</Badge> },
              { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
            ]}
            rows={pending}
            onRowClick={r => navigate(`/lab/orders/${r._id}`)}
          />
        </section>
      </div>
    </Layout>
  )
}
