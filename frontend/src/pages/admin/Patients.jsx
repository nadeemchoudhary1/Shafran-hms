import React, { useCallback, useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { formatDate } from '../../utils/dates.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Step 16 production-acceptance audit — this page was still reading the
// mock demo store (state.patients), so it always showed fabricated rows
// to admins in production. Now wired to the same real patientService
// already used by reception/PatientList.jsx (server-side search,
// bounded/paginated fetch — never the whole patient database at once).
// No row click: /admin/patients/:id renders the still-mock
// PatientActivity.jsx (explicitly out of scope, see Step 14J and Step
// 16 reports) — routing a real patient _id into that mock lookup would
// only produce a blank page, so this stays a read-only list for now.
export default function AdminPatients() {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const limit = 20

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await patientService.listPatients({ q: q.trim() || undefined, page, limit })
      setItems(result.items)
      setTotal(result.total)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [q, page])

  useEffect(() => {
    const timer = setTimeout(load, q ? 300 : 0)
    return () => clearTimeout(timer)
  }, [q, page, load])

  useEffect(() => { setPage(1) }, [q])

  return (
    <Layout title={t('pageTitles.patientDatabase')}>
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by name, MRN or phone…" />

        {error ? (
          <div className="bg-danger-tint border border-danger/25 rounded-xl p-5 text-sm text-danger flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" onClick={load}>{t('common.retry')}</Button>
          </div>
        ) : loading ? (
          <div className="bg-surface border border-borderc rounded-xl p-10 text-center text-sm text-muted">Loading patients…</div>
        ) : (
          <>
            <DataTable
              keyField="_id"
              emptyTitle="No patients found"
              columns={[
                { key: 'mrn', label: 'MRN', render: r => <span className="font-mono">{r.mrn}</span> },
                { key: 'name', label: 'Name' },
                { key: 'gender', label: 'Gender' },
                { key: 'phone', label: 'Phone', render: r => <span className="font-mono text-xs">{r.phone}</span> },
                { key: 'departmentCode', label: 'Department', render: r => r.departmentCode || '—' },
                { key: 'createdAt', label: 'Registration Date', render: r => formatDate(r.createdAt) },
                { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
              ]}
              rows={items}
            />
            {total > limit && (
              <div className="flex items-center justify-between text-sm text-muted">
                <span>{total} patient{total === 1 ? '' : 's'} total</span>
                <div className="flex gap-2">
                  <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>← Previous</Button>
                  <Button variant="secondary" disabled={page * limit >= total} onClick={() => setPage(p => p + 1)}>Next →</Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  )
}
