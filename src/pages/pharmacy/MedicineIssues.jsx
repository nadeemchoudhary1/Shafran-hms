import React, { useCallback, useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import { Button } from '../../components/FormField.jsx'
import * as pharmacyService from '../../api/pharmacyService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDateTime } from '../../utils/dates.js'

// All medicine issue events — real backend data only (GET
// /pharmacy/issues, one bounded page, limit 100). No backend
// "search by patient name" param, so the search box narrows the
// already-fetched page.
export default function PharmacyMedicineIssues() {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [issues, setIssues] = useState([])
  const [patientById, setPatientById] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { items } = await pharmacyService.listMedicineIssues({ limit: 100 })
      setIssues(items)
      const uniqueIds = [...new Set(items.map(i => i.patientId))]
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
  const filtered = issues.filter(i => !term || patientById[i.patientId]?.name?.toLowerCase().includes(term))
    .sort((a, b) => new Date(b.issuedAt) - new Date(a.issuedAt))

  return (
    <Layout title={t('nav.medicineIssues')}>
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by patient…" />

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
            emptyTitle="No medicine issues yet"
            columns={[
              { key: 'issuedAt', label: t('common.date'), render: r => <span className="font-mono text-xs">{formatDateTime(r.issuedAt)}</span> },
              { key: 'patient', label: t('common.patient'), render: r => patientById[r.patientId]?.name || '—' },
              { key: 'prescriptionId', label: 'Prescription', render: r => <span className="font-mono text-xs">{r.prescriptionId}</span> },
              { key: 'items', label: t('nav.medicines'), render: r => r.items.map(it => `${it.name} ×${it.issuedQuantity}`).join(', ') },
              { key: 'total', label: 'Total', render: r => `$${r.items.reduce((s, it) => s + it.lineTotal, 0).toFixed(2)}` },
            ]}
            rows={filtered}
          />
        )}
      </div>
    </Layout>
  )
}
