import React, { useCallback, useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import Modal from '../../components/Modal.jsx'
import StatCard from '../../components/StatCard.jsx'
import { Select, Button } from '../../components/FormField.jsx'
import * as auditService from '../../api/auditService.js'
import * as userService from '../../api/userService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { formatDateTime } from '../../utils/dates.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Step 14J — real backend data only, read-only (the frontend never
// creates/edits/deletes an audit record — see auditService.js's "one
// true write path", never called from here). `q` is the backend's own
// regex-on-`action` search — the "Record Type" filter is a bounded
// client-side narrowing over the current fetched page (mirrors the
// resourceType values actually present on this page), never a fetch of
// the full audit collection. metadata/previousState/newState shown in
// the detail modal are exactly what the backend already redacted
// (auditService.js's whitelist strips password/token/PIN/card fields
// before ever writing the record) — nothing here re-parses or
// "un-redacts" that.
export default function AdminAudit() {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [resourceType, setResourceType] = useState('')
  const [page, setPage] = useState(1)
  const limit = 50

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [summary, setSummary] = useState(null)
  const [actorById, setActorById] = useState({})
  const [patientById, setPatientById] = useState({})

  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [result, summaryResult] = await Promise.all([
        auditService.listAuditLogs({ q: q.trim() || undefined, resourceType: resourceType || undefined, page, limit }),
        summary === null ? auditService.getAuditSummary() : Promise.resolve(summary),
      ])
      setItems(result.items)
      setTotal(result.total)
      setSummary(summaryResult)

      const uniqueActorIds = [...new Set(result.items.map(a => a.actorUserId).filter(Boolean))]
      const uniquePatientIds = [...new Set(result.items.map(a => a.patientId).filter(Boolean))]
      const [actors, patients] = await Promise.all([
        Promise.all(uniqueActorIds.map(uid => userService.getUser(uid).catch(() => null))),
        Promise.all(uniquePatientIds.map(pid => patientService.getPatient(pid).catch(() => null))),
      ])
      setActorById(Object.fromEntries(uniqueActorIds.map((uid, i) => [uid, actors[i]])))
      setPatientById(Object.fromEntries(uniquePatientIds.map((pid, i) => [pid, patients[i]])))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, resourceType, page])

  useEffect(() => {
    const timer = setTimeout(load, q ? 300 : 0)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, resourceType, page])

  useEffect(() => { setPage(1) }, [q, resourceType])

  async function openDetail(row) {
    setDetail(row)
    setDetailError(null)
    setDetailLoading(true)
    try {
      const entry = await auditService.getAuditLog(row._id)
      setDetail(entry)
    } catch (err) {
      setDetailError(getErrorMessage(err))
    } finally {
      setDetailLoading(false)
    }
  }

  const resourceTypes = [...new Set(items.map(a => a.resourceType).filter(Boolean))].sort()

  if (loading && !items.length) return <Layout title={t('pageTitles.auditTrail')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('pageTitles.auditTrail')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('common.retry')}</Button>
      </Layout>
    )
  }

  return (
    <Layout title={t('pageTitles.auditTrail')}>
      <div className="flex flex-col gap-4">
        {summary && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <StatCard label="Total Events" value={summary.totalEvents} />
            <StatCard label="Failed Logins (24h)" value={summary.failedLogins24h} tone={summary.failedLogins24h ? 'danger' : 'ink'} />
            <StatCard label="This Page" value={total} />
          </div>
        )}

        <div className="flex flex-wrap gap-2 items-end">
          <SearchInput value={q} onChange={setQ} placeholder="Search action…" />
          <Select value={resourceType} onChange={e => setResourceType(e.target.value)} className="!w-48">
            <option value="">All record types</option>
            {resourceTypes.map(rt => <option key={rt}>{rt}</option>)}
          </Select>
        </div>

        {loading ? (
          <div className="bg-surface border border-borderc rounded-xl p-10 text-center text-sm text-muted">{t('common.loading')}</div>
        ) : (
          <>
            <DataTable
              keyField="_id"
              emptyTitle="No audit records"
              columns={[
                { key: 'action', label: 'Action', render: r => <span className="font-mono text-xs">{r.action}</span> },
                { key: 'resourceType', label: 'Record Type', render: r => r.resourceType || '—' },
                { key: 'resourceId', label: 'Record ID', render: r => <span className="font-mono text-xs">{r.resourceId || '—'}</span> },
                { key: 'actor', label: 'Performed By', render: r => actorById[r.actorUserId]?.name || (r.actorUserId ? '—' : 'System') },
                { key: 'actorRole', label: 'Role', render: r => r.actorRole || '—' },
                { key: 'patient', label: 'Patient', render: r => patientById[r.patientId]?.mrn || '—' },
                { key: 'success', label: 'Result', render: r => <Badge tone={r.success ? 'success' : 'danger'}>{r.success ? 'Success' : 'Failed'}</Badge> },
                { key: 'timestamp', label: 'Timestamp', render: r => <span className="font-mono text-xs">{formatDateTime(r.timestamp)}</span> },
              ]}
              rows={items}
              onRowClick={openDetail}
            />
            {total > limit && (
              <div className="flex items-center justify-between text-sm text-muted">
                <span>{total} record{total === 1 ? '' : 's'} total</span>
                <div className="flex gap-2">
                  <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>← Previous</Button>
                  <Button variant="secondary" disabled={page * limit >= total} onClick={() => setPage(p => p + 1)}>Next →</Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <Modal open={!!detail} onClose={() => setDetail(null)} title="Audit Record" wide>
        {detail && (
          <div className="flex flex-col gap-4 text-sm">
            {detailLoading && <p className="text-muted">{t('common.loading')}</p>}
            {detailError && <p className="text-danger">{detailError}</p>}
            <dl className="grid sm:grid-cols-2 gap-x-4 gap-y-3">
              <Row label="Action" value={detail.action} mono />
              <Row label="Result" value={detail.success ? 'Success' : `Failed${detail.failureReason ? ` — ${detail.failureReason}` : ''}`} />
              <Row label="Performed By" value={actorById[detail.actorUserId]?.name || (detail.actorUserId ? detail.actorUserId : 'System')} />
              <Row label="Role" value={detail.actorRole || '—'} />
              <Row label="Record Type" value={detail.resourceType || '—'} />
              <Row label="Record ID" value={detail.resourceId || '—'} mono />
              {detail.patientId && <Row label="Patient" value={patientById[detail.patientId]?.name ? `${patientById[detail.patientId].name} (${patientById[detail.patientId].mrn})` : detail.patientId} />}
              {detail.visitId && <Row label="Visit" value={detail.visitId} mono />}
              {detail.targetUserId && <Row label="Target User" value={detail.targetUserId} mono />}
              <Row label="Timestamp" value={formatDateTime(detail.timestamp)} />
              {detail.ipAddress && <Row label="IP Address" value={detail.ipAddress} mono />}
            </dl>
            {(detail.metadata || detail.previousState || detail.newState) && (
              <div className="flex flex-col gap-3 pt-3 border-t border-borderc">
                {detail.metadata && <JsonBlock label="Metadata" value={detail.metadata} />}
                {detail.previousState && <JsonBlock label="Previous State" value={detail.previousState} />}
                {detail.newState && <JsonBlock label="New State" value={detail.newState} />}
              </div>
            )}
          </div>
        )}
      </Modal>
    </Layout>
  )
}

function Row({ label, value, mono }) {
  return (
    <div>
      <dt className="text-xs text-muted uppercase tracking-wide mb-0.5">{label}</dt>
      <dd className={`text-ink ${mono ? 'font-mono text-xs break-all' : ''}`}>{value ?? '—'}</dd>
    </div>
  )
}

// Renders exactly what the backend returned — already passed through
// its own redaction whitelist before ever being persisted. No
// client-side transformation that could reveal anything the backend
// chose to redact.
function JsonBlock({ label, value }) {
  return (
    <div>
      <p className="text-xs font-medium text-muted uppercase tracking-wide mb-1.5">{label}</p>
      <pre className="bg-base/60 border border-borderc rounded-lg p-3 text-xs overflow-x-auto whitespace-pre-wrap break-all">{JSON.stringify(value, null, 2)}</pre>
    </div>
  )
}
