import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import * as radiologyService from '../../api/radiologyService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate } from '../../utils/dates.js'

// Completed radiology requests — real backend data, server-side filtered
// by status:'Completed' (GET /radiology/requests?status=Completed).
export default function RadiologyReports() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [requests, setRequests] = useState([])
  const [patientById, setPatientById] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { items } = await radiologyService.listRadiologyRequests({ status: 'Completed', limit: 100 })
      setRequests(items)
      const uniqueIds = [...new Set(items.map(r => r.patientId))]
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
  const filtered = requests.filter(r => {
    if (!term) return true
    const p = patientById[r.patientId]
    return p?.name?.toLowerCase().includes(term) || r.studyName.toLowerCase().includes(term)
  }).sort((a, b) => new Date(b.requestedAt) - new Date(a.requestedAt))

  return (
    <Layout title={t('nav.reports')}>
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by patient or study type…" />

        {error ? (
          <div className="bg-danger-tint border border-danger/25 rounded-xl p-5 text-sm text-danger flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
          </div>
        ) : loading ? (
          <div className="bg-surface border border-borderc rounded-xl p-10 text-center text-sm text-muted">{t('common.loading')}</div>
        ) : (
          <DataTable
            keyField="_id"
            emptyTitle="No radiology reports yet"
            columns={[
              { key: 'patient', label: t('common.patient'), render: r => patientById[r.patientId]?.name || '—' },
              { key: 'studyName', label: t('radiology.studyType'), render: r => r.studyName },
              { key: 'date', label: t('common.date'), render: r => formatDate(r.requestedAt) },
              { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
            ]}
            rows={filtered}
            onRowClick={r => navigate(`/radiology/requests/${r._id}`)}
          />
        )}
      </div>
    </Layout>
  )
}
