import React from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { todayISO, formatDate } from '../../utils/dates.js'

// Upcoming follow-ups across all of this doctor's patients — see blueprint §7.
export default function DoctorFollowUps() {
  const { currentUser } = useAuth()
  const { state } = useActions()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const today = todayISO()

  const rows = state.consultations
    .filter(c => c.doctorId === currentUser.id && c.followUpDate && c.followUpDate >= today)
    .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate))

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }
  function patientIdOf(c) { return c.patientId }

  return (
    <Layout title={t('nav.followUps')}>
      <DataTable
        emptyTitle="No upcoming follow-ups"
        columns={[
          { key: 'patient', label: t('common.patient'), render: r => patientName(r.patientId) },
          { key: 'mrn', label: t('common.mrn'), render: r => <span className="font-mono text-xs">{r.patientId}</span> },
          { key: 'diagnosis', label: 'Last Diagnosis', render: r => r.diagnosis || '—' },
          { key: 'followUpDate', label: 'Follow-up Date', render: r => formatDate(r.followUpDate) },
        ]}
        rows={rows}
        onRowClick={r => navigate(`/doctor/patients/${patientIdOf(r)}`)}
      />
    </Layout>
  )
}
