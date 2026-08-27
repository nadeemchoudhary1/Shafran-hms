import React from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import StatCard from '../../components/StatCard.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { bedLabel } from '../../demo/data/wards.js'
import { todayISO } from '../../utils/dates.js'

// Combined OPD + IPD overview for Nursing / Ward Staff — see blueprint §1.
export default function NursingDashboard() {
  const { state } = useActions()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const today = todayISO()

  const todaysAppts = state.appointments.filter(a => a.date === today)
  const waiting = todaysAppts.filter(a => ['Arrived', 'Waiting'].includes(a.status))
  const inConsultation = todaysAppts.filter(a => a.status === 'In Consultation')
  const completed = todaysAppts.filter(a => a.status === 'Completed')
  const admitted = state.ipdAdmissions.filter(a => a.status === 'Admitted')
  const myTasks = state.tasks.filter(t2 => t2.assignedTo === 'U-NURSE-1' && t2.status !== 'Completed')

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }
  function doctorName(id) { return state.doctors.find(d => d.id === id)?.name || '—' }

  return (
    <Layout title={t('nav.dashboard')}>
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <StatCard label={t('opd.todaysPatients')} value={todaysAppts.length} />
          <StatCard label={t('opd.waitingPatients')} value={waiting.length} />
          <StatCard label={t('opd.inConsultation')} value={inConsultation.length} />
          <StatCard label={t('opd.completedVisits')} value={completed.length} />
          <StatCard label={t('ipd.admittedPatients')} value={admitted.length} />
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          <section>
            <h2 className="font-display text-base font-semibold text-ink mb-3">{t('opd.title')}</h2>
            <DataTable
              emptyTitle="No OPD patients today"
              columns={[
                { key: 'time', label: t('common.time'), render: r => <span className="font-mono">{r.time}</span> },
                { key: 'patient', label: t('common.patient'), render: r => patientName(r.patientId) },
                { key: 'doctor', label: t('common.doctor'), render: r => doctorName(r.doctorId) },
                { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
              ]}
              rows={todaysAppts.slice(0, 6)}
              onRowClick={() => navigate('/nursing/opd')}
            />
          </section>

          <section>
            <h2 className="font-display text-base font-semibold text-ink mb-3">{t('ipd.admittedPatients')}</h2>
            <DataTable
              emptyTitle="No admitted patients"
              columns={[
                { key: 'patient', label: t('common.patient'), render: r => patientName(r.patientId) },
                { key: 'bed', label: t('ipd.bed'), render: r => bedLabel(r.bedId) },
                { key: 'doctor', label: t('ipd.attendingDoctor'), render: r => doctorName(r.attendingDoctorId) },
              ]}
              rows={admitted.slice(0, 6)}
              onRowClick={r => navigate(`/nursing/ipd/${r.id}`)}
            />
          </section>
        </div>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">{t('ipd.nursingTasks')}</h2>
          <DataTable
            emptyTitle="No open tasks"
            columns={[
              { key: 'title', label: 'Task' },
              { key: 'department', label: t('common.department'), render: r => r.department || '—' },
              { key: 'priority', label: t('common.priority') },
              { key: 'dueDate', label: t('common.dueDate') },
              { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
            ]}
            rows={myTasks}
            onRowClick={() => navigate('/nursing/tasks')}
          />
        </section>
      </div>
    </Layout>
  )
}
