import React from 'react'
import BillingLayout from '../../components/BillingLayout.jsx'
import DataTable from '../../components/DataTable.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDateTime } from '../../utils/dates.js'

export default function BillingPayments() {
  const { state } = useActions()
  const { t } = useTranslation()

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }

  const rows = [...state.payments].sort((a, b) => new Date(b.recordedAt) - new Date(a.recordedAt))

  return (
    <BillingLayout title={t('nav.payments')}>
      <DataTable
        emptyTitle="No payments recorded yet"
        columns={[
          { key: 'recordedAt', label: t('common.date'), render: r => formatDateTime(r.recordedAt) },
          { key: 'patient', label: t('common.patient'), render: r => patientName(r.patientId) },
          { key: 'billId', label: t('billing.invoice'), render: r => <span className="font-mono text-xs">{r.billId}</span> },
          { key: 'amount', label: t('billing.amount'), render: r => `$${r.amount.toFixed(2)}` },
          { key: 'method', label: 'Method' },
        ]}
        rows={rows}
      />
    </BillingLayout>
  )
}
