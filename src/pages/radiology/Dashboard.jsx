import React from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import StatCard from '../../components/StatCard.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate } from '../../utils/dates.js'

export default function RadiologyDashboard() {
  const { state } = useActions()
  const navigate = useNavigate()
  const { t } = useTranslation()

  // Only requests the doctor has actually sent (Demo Forward) are on radiology's radar — see blueprint §11.
  const visible = state.radiologyOrders.filter(o => o.notifiedRadiology)
  const counts = {
    [t('radiology.pendingRequests')]: visible.filter(o => o.status === 'Pending').length,
    [t('radiology.scheduled')]: visible.filter(o => o.status === 'Scheduled').length,
    [t('radiology.inProgress')]: visible.filter(o => o.status === 'In Progress').length,
    [t('radiology.reportPending')]: visible.filter(o => o.status === 'Report Pending').length,
    [t('radiology.reportCompleted')]: visible.filter(o => o.status === 'Verified').length,
  }

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }
  function doctorName(id) { return state.doctors.find(d => d.id === id)?.name || '—' }

  const pending = visible.filter(o => o.status !== 'Verified').sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  return (
    <Layout title={`${t('radiology.title')} — ${t('nav.overview')}`}>
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {Object.entries(counts).map(([k, v]) => <StatCard key={k} label={k} value={v} />)}
        </div>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">{t('nav.requests')}</h2>
          <DataTable
            emptyTitle="No radiology requests received yet"
            emptyDescription="Requests appear here once a doctor sends them via Demo Forward."
            columns={[
              { key: 'id', label: 'Request ID', render: r => <span className="font-mono text-xs">{r.id}</span> },
              { key: 'patient', label: t('common.patient'), render: r => patientName(r.patientId) },
              { key: 'studyType', label: t('radiology.studyType'), render: r => r.studyType },
              { key: 'doctor', label: t('common.doctor'), render: r => doctorName(r.doctorId) },
              { key: 'date', label: t('common.date'), render: r => formatDate(r.createdAt) },
              { key: 'priority', label: t('common.priority'), render: r => <Badge tone={r.priority === 'STAT' ? 'danger' : r.priority === 'Urgent' ? 'warning' : 'neutral'}>{r.priority}</Badge> },
              { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
            ]}
            rows={pending}
            onRowClick={r => navigate(`/radiology/requests/${r.id}`)}
          />
        </section>
      </div>
    </Layout>
  )
}
