import React, { useCallback, useEffect, useState } from 'react'
import BillingLayout from '../../components/BillingLayout.jsx'
import DataTable from '../../components/DataTable.jsx'
import { Button } from '../../components/FormField.jsx'
import * as billingService from '../../api/billingService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDateTime } from '../../utils/dates.js'

// Step 14G — real backend data only (one bounded page, limit 100).
export default function BillingPayments() {
  const { t } = useTranslation()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [payments, setPayments] = useState([])
  const [patientById, setPatientById] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { items } = await billingService.listPayments({ limit: 100 })
      setPayments(items)
      const uniqueIds = [...new Set(items.map(p => p.patientId))]
      const patients = await Promise.all(uniqueIds.map(pid => patientService.getPatient(pid).catch(() => null)))
      setPatientById(Object.fromEntries(uniqueIds.map((pid, i) => [pid, patients[i]])))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) return <BillingLayout title={t('nav.payments')}><p className="text-sm text-muted">{t('common.loading')}</p></BillingLayout>
  if (error) {
    return (
      <BillingLayout title={t('nav.payments')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </BillingLayout>
    )
  }

  return (
    <BillingLayout title={t('nav.payments')}>
      <DataTable
        keyField="_id"
        emptyTitle="No payments recorded yet"
        columns={[
          { key: 'paidAt', label: t('common.date'), render: r => formatDateTime(r.paidAt) },
          { key: 'receiptNo', label: 'Receipt No.', render: r => <span className="font-mono text-xs">{r.receiptNo}</span> },
          { key: 'patient', label: t('common.patient'), render: r => patientById[r.patientId]?.name || '—' },
          { key: 'amount', label: t('billing.amount'), render: r => billingService.formatMoney(r.amountMinor) },
          { key: 'method', label: 'Method', render: r => r.method },
        ]}
        rows={[...payments].sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt))}
      />
    </BillingLayout>
  )
}
