import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate } from '../../utils/dates.js'

// Verified lab reports across every patient — see blueprint §7.
export default function LabReports() {
  const { state } = useActions()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [q, setQ] = useState('')

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }

  const reports = state.labReports.filter(r => r.status === 'Verified')
    .filter(r => !q.trim() || patientName(r.patientId).toLowerCase().includes(q.toLowerCase()) || r.test.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => new Date(b.verifiedAt) - new Date(a.verifiedAt))

  return (
    <Layout title={t('nav.reports')}>
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by patient or test…" />
        <DataTable
          emptyTitle="No verified reports yet"
          columns={[
            { key: 'patient', label: t('common.patient'), render: r => patientName(r.patientId) },
            { key: 'test', label: 'Test' },
            { key: 'sampleDate', label: 'Sample Date', render: r => formatDate(r.sampleDate) },
            { key: 'verifiedAt', label: 'Verified', render: r => formatDate(r.verifiedAt) },
            { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
          ]}
          rows={reports}
          onRowClick={r => navigate(`/lab/orders/${r.labOrderId}`)}
        />
      </div>
    </Layout>
  )
}
