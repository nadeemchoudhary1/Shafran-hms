import React from 'react'
import Layout from '../../components/Layout.jsx'
import EmptyState from '../../components/EmptyState.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { todayISO, formatDate } from '../../utils/dates.js'

export default function PatientFollowUps() {
  const { currentUser } = useAuth()
  const { state } = useActions()
  const { t } = useTranslation()
  const patient = state.patients.find(p => p.id === currentUser.patientId)
  if (!patient) return <Layout title={t('nav.followUps')}><p className="text-sm text-muted">No patient record linked to this account.</p></Layout>

  const today = todayISO()
  const doctor = state.doctors.find(d => d.id === patient.doctorId)
  const upcoming = state.consultations
    .filter(c => c.patientId === patient.id && c.followUpDate)
    .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate))

  return (
    <Layout title={t('nav.followUps')}>
      {upcoming.length === 0 ? (
        <EmptyState title="No follow-ups scheduled" />
      ) : (
        <div className="flex flex-col gap-3">
          {upcoming.map(c => (
            <div key={c.id} className="bg-surface border border-borderc rounded-xl p-4 shadow-card flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="font-medium text-ink text-sm">{formatDate(c.followUpDate)} — {doctor?.name}</p>
                <p className="text-xs text-muted mt-0.5">{c.diagnosis || c.treatmentPlan || '—'}</p>
              </div>
              <Badge tone={c.followUpDate >= today ? 'brand' : 'neutral'}>{c.followUpDate >= today ? 'Upcoming' : 'Past'}</Badge>
            </div>
          ))}
        </div>
      )}
    </Layout>
  )
}
