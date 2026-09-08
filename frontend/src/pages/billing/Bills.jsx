import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BillingLayout from '../../components/BillingLayout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import CreateInvoiceModal from '../../components/CreateInvoiceModal.jsx'
import { Button } from '../../components/FormField.jsx'
import * as billingService from '../../api/billingService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate } from '../../utils/dates.js'

// Step 14G — real backend data only (one bounded page, limit 100). No
// backend "search by patient name" param on this endpoint, so the
// search box narrows the already-fetched page (same pattern used across
// every staff list since Step 14D).
export default function BillingBills() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [bills, setBills] = useState([])
  const [patientById, setPatientById] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { items } = await billingService.listBills({ limit: 100 })
      setBills(items)
      const uniqueIds = [...new Set(items.map(b => b.patientId))]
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
  const rows = bills.filter(b => {
    if (!term) return true
    const p = patientById[b.patientId]
    return p?.name?.toLowerCase().includes(term) || p?.mrn?.toLowerCase().includes(term)
  }).sort((a, b) => new Date(b.billDate) - new Date(a.billDate))

  return (
    <BillingLayout title={t('nav.bills')}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput value={q} onChange={setQ} placeholder={t('billing.searchPatientBilling')} />
          <Button onClick={() => setCreateOpen(true)}>{t('billing.createInvoice')}</Button>
        </div>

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
            emptyTitle="No bills yet"
            columns={[
              { key: 'billNo', label: t('billing.invoice'), render: r => <span className="font-mono text-xs">{r.billNo}</span> },
              { key: 'patient', label: t('common.patient'), render: r => patientById[r.patientId]?.name || '—' },
              { key: 'date', label: t('common.date'), render: r => formatDate(r.billDate) },
              { key: 'subtotal', label: t('billing.subtotal'), render: r => billingService.formatMoney(r.subtotalMinor) },
              { key: 'taxAmount', label: t('billing.taxAmount'), render: r => billingService.formatMoney(r.taxAmountMinor) },
              { key: 'total', label: t('billing.total'), render: r => billingService.formatMoney(r.totalMinor) },
              { key: 'balance', label: t('billing.balance'), render: r => billingService.formatMoney(r.balanceMinor) },
              { key: 'billStatus', label: 'Bill Status', render: r => <Badge status={r.billStatus} /> },
              { key: 'paymentStatus', label: t('common.status'), render: r => <Badge status={r.paymentStatus} /> },
            ]}
            rows={rows}
            onRowClick={r => navigate(`/billing/bills/${r._id}`)}
          />
        )}
      </div>
      <CreateInvoiceModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={load} />
    </BillingLayout>
  )
}
