import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BillingLayout from '../../components/BillingLayout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import * as billingService from '../../api/billingService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Restricted, billing-relevant patient list — real backend data only,
// built from the same bounded bills page as Bills.jsx/Dashboard.jsx
// (never a full-hospital patient fetch). Outstanding balance is the sum
// of each bill's own already-authoritative `balanceMinor` — never
// independently recalculated.
export default function BillingPatients() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [rows, setRows] = useState([])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { items } = await billingService.listBills({ limit: 100 })
      const byPatient = new Map()
      for (const b of items) {
        const entry = byPatient.get(b.patientId) || { billCount: 0, outstandingMinor: 0 }
        entry.billCount += 1
        entry.outstandingMinor += b.balanceMinor || 0
        byPatient.set(b.patientId, entry)
      }
      const uniqueIds = [...byPatient.keys()]
      const patients = await Promise.all(uniqueIds.map(pid => patientService.getPatient(pid).catch(() => null)))
      setRows(uniqueIds.map((pid, i) => ({ patient: patients[i], ...byPatient.get(pid) })).filter(r => r.patient))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const term = q.trim().toLowerCase()
  const filtered = rows.filter(r => !term || r.patient.name.toLowerCase().includes(term) || r.patient.mrn.toLowerCase().includes(term))

  return (
    <BillingLayout title={t('nav.patients')}>
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder={t('billing.searchPatientBilling')} />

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
            emptyTitle="No patients found"
            columns={[
              { key: 'mrn', label: t('common.mrn'), render: r => <span className="font-mono text-xs">{r.patient.mrn}</span> },
              { key: 'name', label: t('common.name'), render: r => r.patient.name },
              { key: 'billCount', label: t('nav.bills'), render: r => r.billCount },
              { key: 'outstanding', label: t('billing.outstandingBalance'), render: r => billingService.formatMoney(r.outstandingMinor) },
              { key: 'status', label: t('common.status'), render: r => r.outstandingMinor > 0 ? <Badge status="Unpaid" /> : <Badge status="Paid" /> },
            ]}
            rows={filtered.map(r => ({ ...r, _id: r.patient._id }))}
            onRowClick={() => navigate('/billing/bills')}
          />
        )}
      </div>
    </BillingLayout>
  )
}
