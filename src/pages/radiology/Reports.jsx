import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate } from '../../utils/dates.js'

export default function RadiologyReports() {
  const { state } = useActions()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [q, setQ] = useState('')

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }

  const filtered = state.radiologyReports.filter(r => {
    if (!q.trim()) return true
    const term = q.toLowerCase()
    return patientName(r.patientId).toLowerCase().includes(term) || r.studyType.toLowerCase().includes(term)
  }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  return (
    <Layout title={t('nav.reports')}>
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by patient or study type…" />
        <DataTable
          emptyTitle="No radiology reports yet"
          columns={[
            { key: 'patient', label: t('common.patient'), render: r => patientName(r.patientId) },
            { key: 'studyType', label: t('radiology.studyType') },
            { key: 'radiologist', label: 'Radiologist' },
            { key: 'date', label: t('common.date'), render: r => formatDate(r.createdAt) },
            { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
          ]}
          rows={filtered}
          onRowClick={r => navigate(`/radiology/requests/${r.radiologyOrderId}`)}
        />
      </div>
    </Layout>
  )
}
