import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import * as labService from '../../api/labService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { formatDate } from '../../utils/dates.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Step 14D — the search box queries the real `test` server-side filter
// (GET /lab/orders?test=…, a substring match on the ordered test names)
// — there is no backend "search by patient name" param on this endpoint,
// so patient name/MRN matching only narrows the already-fetched,
// bounded page (never a full-hospital fetch).
export default function LabOrdersList() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [orders, setOrders] = useState([])
  const [patientById, setPatientById] = useState({})

  const load = useCallback(async (test) => {
    setLoading(true)
    setError(null)
    try {
      const { items } = await labService.listLabOrders({ test: test || undefined, limit: 100 })
      setOrders(items)
      const uniqueIds = [...new Set(items.map(o => o.patientId))]
      const patients = await Promise.all(uniqueIds.map(pid => patientService.getPatient(pid).catch(() => null)))
      setPatientById(Object.fromEntries(uniqueIds.map((pid, i) => [pid, patients[i]])))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => load(q.trim()), q ? 300 : 0)
    return () => clearTimeout(timer)
  }, [q, load])

  const term = q.trim().toLowerCase()
  const filtered = orders.filter(o => {
    if (!term) return true
    const p = patientById[o.patientId]
    return o.tests.some(t => t.name.toLowerCase().includes(term)) ||
      p?.name?.toLowerCase().includes(term) || p?.mrn?.toLowerCase().includes(term)
  }).sort((a, b) => new Date(b.orderedAt) - new Date(a.orderedAt))

  return (
    <Layout title={t('pageTitles.labOrders')}>
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by patient, MRN or test…" />

        {error ? (
          <div className="bg-danger-tint border border-danger/25 rounded-xl p-5 text-sm text-danger flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" onClick={() => load(q.trim())}>{t('common.retry')}</Button>
          </div>
        ) : loading ? (
          <div className="bg-surface border border-borderc rounded-xl p-10 text-center text-sm text-muted">Loading orders…</div>
        ) : (
          <DataTable
            keyField="_id"
            emptyTitle="No lab orders"
            columns={[
              { key: 'orderNo', label: 'Order No.', render: r => <span className="font-mono text-xs">{r.orderNo}</span> },
              { key: 'patient', label: 'Patient Name', render: r => patientById[r.patientId]?.name || '—' },
              { key: 'mrn', label: 'MRN', render: r => <span className="font-mono text-xs">{patientById[r.patientId]?.mrn || '—'}</span> },
              { key: 'test', label: 'Test', render: r => r.tests.map(t => t.name).join(', ') },
              { key: 'date', label: 'Order Date', render: r => formatDate(r.orderedAt) },
              { key: 'priority', label: t('common.priority'), render: r => <Badge tone={r.priority === 'STAT' ? 'danger' : r.priority === 'Urgent' ? 'warning' : 'neutral'}>{t(`priority.${r.priority}`)}</Badge> },
              { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
            ]}
            rows={filtered}
            onRowClick={r => navigate(`/lab/orders/${r._id}`)}
          />
        )}
      </div>
    </Layout>
  )
}
