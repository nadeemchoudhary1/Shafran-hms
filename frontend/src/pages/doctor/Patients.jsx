import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Step 14C — real backend data only, server-side search (never fetch the
// whole patient list to filter it client-side — mirrors reception's
// already-integrated PatientList.jsx). Note: the backend does not scope
// the patient directory itself to a doctor's own patients (Patient
// records aren't assigned to a single doctor) — every doctor sees the
// same directory reception does, exactly like GET /patients for any
// other patients.view-holding staff role. Visit/consultation access
// stays doctor-scoped (see PatientRecord.jsx).
export default function DoctorPatients() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    const timer = setTimeout(async () => {
      try {
        const result = await patientService.listPatients({ q: q.trim() || undefined, limit: 20 })
        if (cancelled) return
        setItems(result.items)
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, q ? 300 : 0)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [q, refreshKey])

  return (
    <Layout title={t('pageTitles.patients')}>
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by name or MRN…" />

        {error ? (
          <div className="bg-danger-tint border border-danger/25 rounded-xl p-5 text-sm text-danger flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" onClick={() => setRefreshKey(k => k + 1)}>{t('common.retry')}</Button>
          </div>
        ) : loading ? (
          <div className="bg-surface border border-borderc rounded-xl p-10 text-center text-sm text-muted">Loading patients…</div>
        ) : (
          <DataTable
            keyField="_id"
            emptyTitle="No patients found"
            columns={[
              { key: 'mrn', label: 'MRN', render: r => <span className="font-mono">{r.mrn}</span> },
              { key: 'name', label: 'Name' },
              { key: 'age', label: 'Age', render: r => r.age ?? '—' },
              { key: 'department', label: 'Department', render: r => r.departmentCode || '—' },
              { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
            ]}
            rows={items}
            onRowClick={r => navigate(`/doctor/patients/${r._id}`)}
          />
        )}
      </div>
    </Layout>
  )
}
