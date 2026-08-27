import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BillingLayout from '../../components/BillingLayout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Restricted, billing-relevant patient search — see blueprint §2/§7.
export default function BillingPatients() {
  const { state } = useActions()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [q, setQ] = useState('')

  const rows = state.patients
    .filter(p => !q.trim() || p.name.toLowerCase().includes(q.toLowerCase()) || p.id.toLowerCase().includes(q.toLowerCase()))
    .map(p => {
      const bills = state.bills.filter(b => b.patientId === p.id)
      const outstanding = bills.reduce((sum, b) => sum + b.balance, 0)
      return { ...p, billCount: bills.length, outstanding }
    })

  return (
    <BillingLayout title={t('nav.patients')}>
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder={t('billing.searchPatientBilling')} />
        <DataTable
          emptyTitle="No patients found"
          columns={[
            { key: 'id', label: t('common.mrn'), render: r => <span className="font-mono text-xs">{r.id}</span> },
            { key: 'name', label: t('common.name') },
            { key: 'billCount', label: t('nav.bills') },
            { key: 'outstanding', label: t('billing.outstandingBalance'), render: r => `$${r.outstanding.toFixed(2)}` },
            { key: 'status', label: t('common.status'), render: r => r.outstanding > 0 ? <Badge status="Unpaid" /> : <Badge status="Paid" /> },
          ]}
          rows={rows}
          onRowClick={r => navigate('/billing/bills')}
        />
      </div>
    </BillingLayout>
  )
}
