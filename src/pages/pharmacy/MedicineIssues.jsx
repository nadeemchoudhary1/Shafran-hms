import React, { useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDateTime } from '../../utils/dates.js'

// All medicine issue events across every prescription — see blueprint §7.
export default function PharmacyMedicineIssues() {
  const { state } = useActions()
  const { t } = useTranslation()
  const [q, setQ] = useState('')

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }

  const rows = [...state.medicineIssues]
    .filter(i => !q.trim() || patientName(i.patientId).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => new Date(b.issuedAt) - new Date(a.issuedAt))

  return (
    <Layout title={t('nav.medicineIssues')}>
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by patient…" />
        <DataTable
          emptyTitle="No medicine issues yet"
          columns={[
            { key: 'issuedAt', label: t('common.date'), render: r => <span className="font-mono text-xs">{formatDateTime(r.issuedAt)}</span> },
            { key: 'patient', label: t('common.patient'), render: r => patientName(r.patientId) },
            { key: 'prescriptionId', label: 'Prescription', render: r => <span className="font-mono text-xs">{r.prescriptionId}</span> },
            { key: 'items', label: t('nav.medicines'), render: r => r.items.map(it => `${it.name} ×${it.quantity}`).join(', ') },
          ]}
          rows={rows}
        />
      </div>
    </Layout>
  )
}
