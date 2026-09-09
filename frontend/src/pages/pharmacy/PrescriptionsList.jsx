import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import * as prescriptionService from '../../api/prescriptionService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Step 14E — real backend data only (one bounded page, limit 100). No
// backend "search by patient name" param exists on this endpoint, so
// the search box only narrows the already-fetched page (same pattern as
// Lab/Radiology's staff lists from Step 14D). Doctor name isn't shown —
// the endpoint returns a raw doctorId with no populate option, and
// pharmacist holds no users.view to resolve it.
export default function PharmacyPrescriptionsList() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [prescriptions, setPrescriptions] = useState([])
  const [patientById, setPatientById] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { items } = await prescriptionService.listPrescriptions({ limit: 100 })
      const visible = items.filter(r => r.status !== 'Draft')
      setPrescriptions(visible)
      const uniqueIds = [...new Set(visible.map(r => r.patientId))]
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
  const filtered = prescriptions.filter(r => {
    if (!term) return true
    const p = patientById[r.patientId]
    return p?.name?.toLowerCase().includes(term) || p?.mrn?.toLowerCase().includes(term)
  }).sort((a, b) => new Date(b.prescribedAt) - new Date(a.prescribedAt))

  return (
    <Layout title={t('pageTitles.prescriptions')}>
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by patient or MRN…" />

        {error ? (
          <div className="bg-danger-tint border border-danger/25 rounded-xl p-5 text-sm text-danger flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" onClick={load}>{t('common.retry')}</Button>
          </div>
        ) : loading ? (
          <div className="bg-surface border border-borderc rounded-xl p-10 text-center text-sm text-muted">Loading prescriptions…</div>
        ) : (
          <DataTable
            keyField="_id"
            emptyTitle="No prescriptions"
            columns={[
              { key: 'patient', label: 'Patient', render: r => patientById[r.patientId]?.name || '—' },
              { key: 'mrn', label: 'MRN', render: r => <span className="font-mono text-xs">{patientById[r.patientId]?.mrn || '—'}</span> },
              { key: 'age', label: 'Age', render: r => patientById[r.patientId]?.age ?? '—' },
              { key: 'medicines', label: 'Medicines', render: r => r.items.map(i => i.name).join(', ') },
              { key: 'status', label: 'Medication Status', render: r => <Badge status={r.status} /> },
            ]}
            rows={filtered}
            onRowClick={r => navigate(`/pharmacy/prescriptions/${r._id}`)}
          />
        )}
      </div>
    </Layout>
  )
}
