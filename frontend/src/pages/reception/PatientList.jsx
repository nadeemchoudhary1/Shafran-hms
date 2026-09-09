import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import Modal from '../../components/Modal.jsx'
import PatientSearchOrRegister from '../../components/PatientSearchOrRegister.jsx'
import { Button } from '../../components/FormField.jsx'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { formatDate } from '../../utils/dates.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

export default function ReceptionPatientList() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [registerOpen, setRegisterOpen] = useState(false)
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const limit = 20

  // Debounced server-side search — never fetch the whole patient
  // database to filter it client-side (§37).
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    const timer = setTimeout(async () => {
      try {
        const result = await patientService.listPatients({ q: q.trim() || undefined, page, limit })
        if (cancelled) return
        setItems(result.items)
        setTotal(result.total)
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, q ? 300 : 0)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [q, page, refreshKey])

  function handleRegistered() {
    setRegisterOpen(false)
    setPage(1)
    setRefreshKey(k => k + 1)
  }

  return (
    <Layout title={t('pageTitles.patients')}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput value={q} onChange={v => { setQ(v); setPage(1) }} placeholder="Search by name, MRN or phone…" />
          <Button onClick={() => setRegisterOpen(true)}>+ Register New Patient</Button>
        </div>

        {error ? (
          <div className="bg-danger-tint border border-danger/25 rounded-xl p-5 text-sm text-danger flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" onClick={() => setRefreshKey(k => k + 1)}>{t('common.retry')}</Button>
          </div>
        ) : loading ? (
          <div className="bg-surface border border-borderc rounded-xl p-10 text-center text-sm text-muted">Loading patients…</div>
        ) : (
          <>
            <DataTable
              emptyTitle="No patients found"
              emptyDescription={q ? 'Try a different search term.' : 'Register the first patient to get started.'}
              keyField="_id"
              columns={[
                { key: 'mrn', label: 'MRN', render: r => <span className="font-mono">{r.mrn}</span> },
                { key: 'name', label: 'Patient Name' },
                { key: 'gender', label: 'Gender' },
                { key: 'phone', label: 'Phone', render: r => <span className="font-mono text-xs">{r.phone}</span> },
                { key: 'nationality', label: 'Nationality' },
                { key: 'departmentCode', label: 'Department', render: r => r.departmentCode || '—' },
                { key: 'createdAt', label: 'Registered', render: r => formatDate(r.createdAt) },
                { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
              ]}
              rows={items}
              onRowClick={r => navigate(`/reception/patients/${r._id}`)}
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

      <Modal open={registerOpen} onClose={() => setRegisterOpen(false)} title="Register New Patient" wide>
        <PatientSearchOrRegister onDone={handleRegistered} />
      </Modal>
    </Layout>
  )
}
