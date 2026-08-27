import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BillingLayout from '../../components/BillingLayout.jsx'
import StatCard from '../../components/StatCard.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import CreateInvoiceModal from '../../components/CreateInvoiceModal.jsx'
import { Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { todayISO, formatDate } from '../../utils/dates.js'

export default function BillingDashboard() {
  const { state } = useActions()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [createOpen, setCreateOpen] = useState(false)
  const today = todayISO()

  const todaysBills = state.bills.filter(b => b.createdAt.slice(0, 10) === today)
  const pending = state.bills.filter(b => b.status !== 'Paid')
  const paid = state.bills.filter(b => b.status === 'Paid')
  const outstanding = state.bills.reduce((sum, b) => sum + b.balance, 0)
  const recent = [...state.payments].sort((a, b) => new Date(b.recordedAt) - new Date(a.recordedAt)).slice(0, 6)

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }

  return (
    <BillingLayout title={t('billing.title')}>
      <div className="flex flex-col gap-6">
        <div className="flex justify-end">
          <Button onClick={() => setCreateOpen(true)}>{t('billing.createInvoice')}</Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard label={t('billing.todaysBills')} value={todaysBills.length} />
          <StatCard label={t('billing.pendingPayments')} value={pending.length} tone={pending.length ? 'warning' : 'ink'} />
          <StatCard label={t('billing.paidBills')} value={paid.length} tone="success" />
          <StatCard label={t('billing.outstandingBalance')} value={`$${outstanding.toFixed(2)}`} tone={outstanding ? 'danger' : 'ink'} />
        </div>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">{t('billing.recentTransactions')}</h2>
          <DataTable
            emptyTitle="No transactions yet"
            columns={[
              { key: 'recordedAt', label: t('common.date'), render: r => formatDate(r.recordedAt) },
              { key: 'patient', label: t('common.patient'), render: r => patientName(r.patientId) },
              { key: 'amount', label: t('billing.amount'), render: r => `$${r.amount.toFixed(2)}` },
              { key: 'method', label: 'Method' },
            ]}
            rows={recent}
          />
        </section>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">{t('billing.pendingPayments')}</h2>
          <DataTable
            emptyTitle="No pending bills"
            columns={[
              { key: 'id', label: t('billing.invoice'), render: r => <span className="font-mono text-xs">{r.id}</span> },
              { key: 'patient', label: t('common.patient'), render: r => patientName(r.patientId) },
              { key: 'total', label: t('billing.total'), render: r => `$${r.total.toFixed(2)}` },
              { key: 'balance', label: t('billing.balance'), render: r => `$${r.balance.toFixed(2)}` },
              { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
            ]}
            rows={pending.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))}
            onRowClick={r => navigate(`/billing/bills/${r.id}`)}
          />
        </section>
      </div>

      <CreateInvoiceModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </BillingLayout>
  )
}
