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
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate } from '../../utils/dates.js'

// Report-ready lab orders — real backend data, server-side filtered by
// status:'Report Ready' (GET /lab/orders?status=Report Ready), never a
// client-side filter over the full order list.
export default function LabReports() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [orders, setOrders] = useState([])
  const [patientById, setPatientById] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { items } = await labService.listLabOrders({ status: 'Report Ready', limit: 100 })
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

  useEffect(() => { load() }, [load])

  const term = q.trim().toLowerCase()
  const filtered = orders.filter(o => {
    if (!term) return true
    const p = patientById[o.patientId]
    return p?.name?.toLowerCase().includes(term) || o.tests.some(t => t.name.toLowerCase().includes(term))
  }).sort((a, b) => new Date(b.reportReadyAt || b.verifiedAt) - new Date(a.reportReadyAt || a.verifiedAt))

  return (
    <Layout title={t('nav.reports')}>
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by patient or test…" />

        {error ? (
          <div className="bg-danger-tint border border-danger/25 rounded-xl p-5 text-sm text-danger flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" onClick={load}>{t('common.retry')}</Button>
          </div>
        ) : loading ? (
          <div className="bg-surface border border-borderc rounded-xl p-10 text-center text-sm text-muted">Loading reports…</div>
        ) : (
          <DataTable
            keyField="_id"
            emptyTitle="No verified reports yet"
            columns={[
              { key: 'patient', label: t('common.patient'), render: r => patientById[r.patientId]?.name || '—' },
              { key: 'test', label: 'Test', render: r => r.tests.map(t => t.name).join(', ') },
              { key: 'sampleDate', label: 'Sample Date', render: r => formatDate(r.sample?.collectedAt) },
              { key: 'reportReadyAt', label: 'Verified', render: r => formatDate(r.reportReadyAt) },
              { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
            ]}
            rows={filtered}
            onRowClick={r => navigate(`/lab/orders/${r._id}`)}
          />
        )}
      </div>
    </Layout>
  )
}
