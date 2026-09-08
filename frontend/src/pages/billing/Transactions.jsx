import React, { useCallback, useEffect, useState } from 'react'
import BillingLayout from '../../components/BillingLayout.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import * as billingService from '../../api/billingService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDateTime } from '../../utils/dates.js'

// Unified financial ledger (bills issued + payments received) — real
// backend data only, one bounded page (limit 100) each.
export default function BillingTransactions() {
  const { t } = useTranslation()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [entries, setEntries] = useState([])
  const [patientById, setPatientById] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [billResult, paymentResult] = await Promise.all([
        billingService.listBills({ limit: 100 }),
        billingService.listPayments({ limit: 100 }),
      ])
      const combined = [
        ...billResult.items.map(b => ({ id: b._id, type: 'Invoice Created', patientId: b.patientId, amountMinor: b.totalMinor, at: b.billDate })),
        ...paymentResult.items.map(p => ({ id: p._id, type: 'Payment Received', patientId: p.patientId, amountMinor: p.amountMinor, at: p.paidAt })),
      ].sort((a, b) => new Date(b.at) - new Date(a.at))
      setEntries(combined)
      const uniqueIds = [...new Set(combined.map(e => e.patientId))]
      const patients = await Promise.all(uniqueIds.map(pid => patientService.getPatient(pid).catch(() => null)))
      setPatientById(Object.fromEntries(uniqueIds.map((pid, i) => [pid, patients[i]])))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) return <BillingLayout title={t('nav.transactions')}><p className="text-sm text-muted">{t('common.loading')}</p></BillingLayout>
  if (error) {
    return (
      <BillingLayout title={t('nav.transactions')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </BillingLayout>
    )
  }

  return (
    <BillingLayout title={t('nav.transactions')}>
      <DataTable
        keyField="id"
        emptyTitle="No transactions yet"
        columns={[
          { key: 'at', label: t('common.date'), render: r => formatDateTime(r.at) },
          { key: 'id', label: 'Reference', render: r => <span className="font-mono text-xs">{r.id}</span> },
          { key: 'patient', label: t('common.patient'), render: r => patientById[r.patientId]?.name || '—' },
          { key: 'type', label: t('inventory.transactionType'), render: r => <Badge tone={r.type === 'Payment Received' ? 'success' : 'brand'}>{r.type}</Badge> },
          { key: 'amount', label: t('billing.amount'), render: r => billingService.formatMoney(r.amountMinor) },
        ]}
        rows={entries}
      />
    </BillingLayout>
  )
}
