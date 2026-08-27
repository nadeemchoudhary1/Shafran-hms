import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate } from '../../utils/dates.js'

// Shared by both the "Requests" and "Imaging" nav entries — see blueprint §7.
// `filterStatuses` narrows the board to the relevant slice of the workflow.
export default function RadiologyRequestsList({ title, filterStatuses }) {
  const { state } = useActions()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [q, setQ] = useState('')

  const visible = state.radiologyOrders.filter(o => o.notifiedRadiology)
    .filter(o => !filterStatuses || filterStatuses.includes(o.status))

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }
  function doctorName(id) { return state.doctors.find(d => d.id === id)?.name || '—' }

  const filtered = visible.filter(o => {
    if (!q.trim()) return true
    const term = q.toLowerCase()
    return patientName(o.patientId).toLowerCase().includes(term) || o.studyType.toLowerCase().includes(term) || o.patientId.toLowerCase().includes(term)
  }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  return (
    <Layout title={title}>
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by patient, MRN or study type…" />
        <DataTable
          emptyTitle="No radiology requests"
          columns={[
            { key: 'id', label: 'Request ID', render: r => <span className="font-mono text-xs">{r.id}</span> },
            { key: 'patient', label: t('common.patient'), render: r => patientName(r.patientId) },
            { key: 'mrn', label: t('common.mrn'), render: r => <span className="font-mono text-xs">{r.patientId}</span> },
            { key: 'studyType', label: t('radiology.studyType') },
            { key: 'bodyPart', label: 'Body Part', render: r => r.bodyPart || '—' },
            { key: 'doctor', label: t('common.doctor'), render: r => doctorName(r.doctorId) },
            { key: 'date', label: t('common.date'), render: r => formatDate(r.createdAt) },
            { key: 'priority', label: t('common.priority'), render: r => <Badge tone={r.priority === 'STAT' ? 'danger' : r.priority === 'Urgent' ? 'warning' : 'neutral'}>{r.priority}</Badge> },
            { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
          ]}
          rows={filtered}
          onRowClick={r => navigate(`/radiology/requests/${r.id}`)}
        />
      </div>
    </Layout>
  )
}
