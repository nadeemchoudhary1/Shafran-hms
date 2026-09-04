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

// Step 14D — shared by the "Requests" and "Imaging" nav entries.
// `filterStatuses` is passed straight through as a real server-side
// query param when it narrows to a single status, otherwise applied to
// the fetched (bounded) page — never a full-hospital fetch. There is no
// backend "search by patient name" param on this endpoint, so the search
// box also only narrows the already-fetched page (same pattern as Lab's
// OrdersList.jsx).
export default function RadiologyRequestsList({ title, filterStatuses }) {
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
      const status = filterStatuses?.length === 1 ? filterStatuses[0] : undefined
      const { items } = await radiologyService.listRadiologyRequests({ status, limit: 100 })
      const visible = filterStatuses ? items.filter(o => filterStatuses.includes(o.status)) : items
      setRequests(visible)
      const uniqueIds = [...new Set(visible.map(r => r.patientId))]
      const patients = await Promise.all(uniqueIds.map(pid => patientService.getPatient(pid).catch(() => null)))
      setPatientById(Object.fromEntries(uniqueIds.map((pid, i) => [pid, patients[i]])))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [filterStatuses])

  useEffect(() => { load() }, [load])

  const term = q.trim().toLowerCase()
  const filtered = requests.filter(r => {
    if (!term) return true
    const p = patientById[r.patientId]
    return p?.name?.toLowerCase().includes(term) || p?.mrn?.toLowerCase().includes(term) || r.studyName.toLowerCase().includes(term)
  }).sort((a, b) => new Date(b.requestedAt) - new Date(a.requestedAt))

  return (
    <Layout title={title}>
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by patient, MRN or study…" />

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
            emptyTitle="No radiology requests"
            columns={[
              { key: 'requestNo', label: 'Request No.', render: r => <span className="font-mono text-xs">{r.requestNo}</span> },
              { key: 'patient', label: t('common.patient'), render: r => patientById[r.patientId]?.name || '—' },
              { key: 'mrn', label: t('common.mrn'), render: r => <span className="font-mono text-xs">{patientById[r.patientId]?.mrn || '—'}</span> },
              { key: 'studyName', label: t('radiology.studyType'), render: r => r.studyName },
              { key: 'date', label: t('common.date'), render: r => formatDate(r.requestedAt) },
              { key: 'priority', label: t('common.priority'), render: r => <Badge tone={r.priority === 'Urgent' ? 'warning' : 'neutral'}>{r.priority}</Badge> },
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
