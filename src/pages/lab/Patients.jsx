import React, { useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Restricted, lab-relevant patient list — only patients with lab activity,
// no full clinical chart. See blueprint §7/§25 (same restriction pattern as
// Pharmacy's Patients page).
export default function LabPatients() {
  const { state } = useActions()
  const { t } = useTranslation()
  const [q, setQ] = useState('')

  const patientIds = new Set(state.labOrders.map(o => o.patientId))
  const rows = state.patients.filter(p => patientIds.has(p.id))
    .filter(p => !q.trim() || p.name.toLowerCase().includes(q.toLowerCase()) || p.id.toLowerCase().includes(q.toLowerCase()))

  function latestOrder(patientId) {
    return state.labOrders.filter(o => o.patientId === patientId).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0]
  }

  return (
    <Layout title={t('nav.patients')}>
      <div className="flex flex-col gap-4">
        <p className="text-xs text-muted bg-base/60 border border-borderc rounded-lg px-3 py-2">
          Restricted view — only patients with laboratory activity are shown here.
        </p>
        <SearchInput value={q} onChange={setQ} placeholder="Search by name or MRN…" />
        <DataTable
          emptyTitle="No patients found"
          columns={[
            { key: 'id', label: t('common.mrn'), render: r => <span className="font-mono text-xs">{r.id}</span> },
            { key: 'name', label: t('common.name') },
            { key: 'age', label: t('common.age') },
            { key: 'test', label: 'Latest Test', render: r => latestOrder(r.id)?.test || '—' },
            { key: 'status', label: t('common.status'), render: r => <Badge status={latestOrder(r.id)?.status || 'Pending'} /> },
          ]}
          rows={rows}
        />
      </div>
    </Layout>
  )
}
