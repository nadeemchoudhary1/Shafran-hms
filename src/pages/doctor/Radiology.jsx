import React from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate } from '../../utils/dates.js'

// Cross-patient radiology overview for this doctor — see blueprint §3/§7.
export default function DoctorRadiology() {
  const { currentUser } = useAuth()
  const { state } = useActions()
  const { t } = useTranslation()

  const mine = state.radiologyOrders.filter(o => o.doctorId === currentUser.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }

  return (
    <Layout title={t('nav.radiology')}>
      <DataTable
        emptyTitle="No radiology requests yet"
        columns={[
          { key: 'patient', label: t('common.patient'), render: r => patientName(r.patientId) },
          { key: 'mrn', label: t('common.mrn'), render: r => <span className="font-mono text-xs">{r.patientId}</span> },
          { key: 'studyType', label: t('radiology.studyType') },
          { key: 'date', label: t('common.date'), render: r => formatDate(r.createdAt) },
          { key: 'priority', label: t('common.priority') },
          { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
        ]}
        rows={mine}
      />
    </Layout>
  )
}
