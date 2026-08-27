import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BillingLayout from '../../components/BillingLayout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import CreateInvoiceModal from '../../components/CreateInvoiceModal.jsx'
import { Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate } from '../../utils/dates.js'

export default function BillingBills() {
  const { state } = useActions()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [createOpen, setCreateOpen] = useState(false)

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }

  const rows = [...state.bills]
    .filter(b => !q.trim() || patientName(b.patientId).toLowerCase().includes(q.toLowerCase()) || b.patientId.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  return (
    <BillingLayout title={t('nav.bills')}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput value={q} onChange={setQ} placeholder={t('billing.searchPatientBilling')} />
          <Button onClick={() => setCreateOpen(true)}>{t('billing.createInvoice')}</Button>
        </div>
        <DataTable
          emptyTitle="No bills yet"
          columns={[
            { key: 'id', label: t('billing.invoice'), render: r => <span className="font-mono text-xs">{r.id}</span> },
            { key: 'patient', label: t('common.patient'), render: r => patientName(r.patientId) },
            { key: 'date', label: t('common.date'), render: r => formatDate(r.createdAt) },
            { key: 'subtotal', label: t('billing.subtotal'), render: r => `$${r.subtotal.toFixed(2)}` },
            { key: 'taxAmount', label: t('billing.taxAmount'), render: r => `$${r.taxAmount.toFixed(2)}` },
            { key: 'total', label: t('billing.total'), render: r => `$${r.total.toFixed(2)}` },
            { key: 'balance', label: t('billing.balance'), render: r => `$${r.balance.toFixed(2)}` },
            { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
          ]}
          rows={rows}
          onRowClick={r => navigate(`/billing/bills/${r.id}`)}
        />
      </div>
      <CreateInvoiceModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </BillingLayout>
  )
}
