import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import StatCard from '../../components/StatCard.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import * as prescriptionService from '../../api/prescriptionService.js'
import * as pharmacyService from '../../api/pharmacyService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { todayISO, formatDate } from '../../utils/dates.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Step 14E — real backend data only. `listPrescriptions` isn't scoped to
// a single doctor/patient for the `pharmacist` role (any pharmacist may
// process any finalized prescription) — this fetches one bounded page
// (limit 100) via the real endpoint, never the full hospital dataset.
// Inventory status (Normal/Low Stock/Near Expiry/Expired) is always the
// backend's own `batch.stockStatus`, never recomputed here.
export default function PharmacyDashboard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [pending, setPending] = useState([])
  const [issuesTodayCount, setIssuesTodayCount] = useState(0)
  const [batchCounts, setBatchCounts] = useState({ 'Low Stock': 0, 'Near Expiry': 0, Expired: 0 })
  const [patientById, setPatientById] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const today = todayISO()
      const [finalized, partial, batches, issues] = await Promise.all([
        prescriptionService.listPrescriptions({ status: 'Finalized', limit: 100 }),
        prescriptionService.listPrescriptions({ status: 'Partially Dispensed', limit: 100 }),
        pharmacyService.listBatches({ limit: 100 }),
        pharmacyService.listMedicineIssues({ limit: 100 }),
      ])
      const rxItems = [...finalized.items, ...partial.items]
      setPending(rxItems)
      setIssuesTodayCount(issues.items.filter(i => i.issuedAt.slice(0, 10) === today).length)
      setBatchCounts({
        'Low Stock': batches.items.filter(b => b.stockStatus === 'Low Stock').length,
        'Near Expiry': batches.items.filter(b => b.stockStatus === 'Near Expiry').length,
        Expired: batches.items.filter(b => b.stockStatus === 'Expired').length,
      })
      const uniqueIds = [...new Set(rxItems.map(r => r.patientId))]
      const patients = await Promise.all(uniqueIds.map(pid => patientService.getPatient(pid).catch(() => null)))
      setPatientById(Object.fromEntries(uniqueIds.map((pid, i) => [pid, patients[i]])))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) return <Layout title={t('pageTitles.pharmacyOverview')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('pageTitles.pharmacyOverview')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('common.retry')}</Button>
      </Layout>
    )
  }

  return (
    <Layout title={t('pageTitles.pharmacyOverview')}>
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <StatCard label="Pending Prescriptions" value={pending.length} />
          <StatCard label="Today's Issues" value={issuesTodayCount} />
          <StatCard label="Low Stock" value={batchCounts['Low Stock']} tone={batchCounts['Low Stock'] ? 'warning' : 'ink'} />
          <StatCard label="Near Expiry" value={batchCounts['Near Expiry']} tone={batchCounts['Near Expiry'] ? 'saffron' : 'ink'} />
          <StatCard label="Expired" value={batchCounts.Expired} tone={batchCounts.Expired ? 'danger' : 'ink'} />
        </div>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">Pending Prescriptions</h2>
          <DataTable
            keyField="_id"
            emptyTitle="No prescriptions pending"
            columns={[
              { key: 'patient', label: 'Patient', render: r => patientById[r.patientId]?.name || '—' },
              { key: 'mrn', label: 'MRN', render: r => <span className="font-mono text-xs">{patientById[r.patientId]?.mrn || '—'}</span> },
              { key: 'medicines', label: 'Medicines', render: r => r.items.map(i => i.name).join(', ') },
              { key: 'date', label: 'Date', render: r => formatDate(r.prescribedAt) },
              { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
            ]}
            rows={pending.sort((a, b) => new Date(a.prescribedAt) - new Date(b.prescribedAt))}
            onRowClick={r => navigate(`/pharmacy/prescriptions/${r._id}`)}
          />
        </section>
      </div>
    </Layout>
  )
}
