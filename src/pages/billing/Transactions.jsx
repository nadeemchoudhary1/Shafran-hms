import React from 'react'
import BillingLayout from '../../components/BillingLayout.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDateTime } from '../../utils/dates.js'

// Unified financial ledger — bills issued + payments received — see
// blueprint §7 ("Payments" is receipts only, "Transactions" is the full log).
export default function BillingTransactions() {
  const { state } = useActions()
  const { t } = useTranslation()

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }

  const entries = [
    ...state.bills.map(b => ({ id: b.id, type: 'Invoice Created', patientId: b.patientId, amount: b.total, at: b.createdAt })),
    ...state.payments.map(p => ({ id: p.id, type: 'Payment Received', patientId: p.patientId, amount: p.amount, at: p.recordedAt })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at))

  return (
    <BillingLayout title={t('nav.transactions')}>
      <DataTable
        emptyTitle="No transactions yet"
        columns={[
          { key: 'at', label: t('common.date'), render: r => formatDateTime(r.at) },
          { key: 'id', label: 'Reference', render: r => <span className="font-mono text-xs">{r.id}</span> },
          { key: 'patient', label: t('common.patient'), render: r => patientName(r.patientId) },
          { key: 'type', label: t('inventory.transactionType'), render: r => <Badge tone={r.type === 'Payment Received' ? 'success' : 'brand'}>{r.type}</Badge> },
          { key: 'amount', label: t('billing.amount'), render: r => `$${r.amount.toFixed(2)}` },
        ]}
        rows={entries}
      />
    </BillingLayout>
  )
}
