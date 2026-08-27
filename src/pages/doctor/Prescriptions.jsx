import React from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate } from '../../utils/dates.js'

// Cross-patient prescription overview for this doctor — see blueprint §7.
export default function DoctorPrescriptions() {
  const { currentUser } = useAuth()
  const { state } = useActions()
  const { t } = useTranslation()

  const mine = state.prescriptions.filter(r => r.doctorId === currentUser.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }

  return (
    <Layout title={t('nav.prescriptions')}>
      <DataTable
        emptyTitle="No prescriptions yet"
        columns={[
          { key: 'patient', label: t('common.patient'), render: r => patientName(r.patientId) },
          { key: 'mrn', label: t('common.mrn'), render: r => <span className="font-mono text-xs">{r.patientId}</span> },
          { key: 'medicines', label: t('nav.medicines'), render: r => r.medicines.map(m => m.name).join(', ') },
          { key: 'date', label: t('common.date'), render: r => formatDate(r.createdAt) },
          { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
        ]}
        rows={mine}
      />
    </Layout>
  )
}
