import React, { useMemo, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import StatCard from '../../components/StatCard.jsx'
import Badge from '../../components/Badge.jsx'
import AppointmentStatusControl from '../../components/AppointmentStatusControl.jsx'
import { Select } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { todayISO } from '../../utils/dates.js'

// OPD queue board — see blueprint §1A. Reuses the same appointment status
// machine reception/doctor already drive, so nursing's check-in/queue
// actions are reflected everywhere instantly (shared demo state).
export default function NursingOPD() {
  const { state } = useActions()
  const { t } = useTranslation()
  const today = todayISO()
  const [doctorId, setDoctorId] = useState('')

  const todays = state.appointments.filter(a => a.date === today)
    .filter(a => !doctorId || a.doctorId === doctorId)
    .sort((a, b) => a.time.localeCompare(b.time))

  const waiting = todays.filter(a => ['Arrived', 'Waiting'].includes(a.status))
  const inConsultation = todays.filter(a => a.status === 'In Consultation')
  const completed = todays.filter(a => a.status === 'Completed')

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }
  function doctorName(id) { return state.doctors.find(d => d.id === id)?.name || '—' }

  const doctorQueues = useMemo(() => {
    const byDoctor = {}
    todays.forEach(a => { (byDoctor[a.doctorId] = byDoctor[a.doctorId] || []).push(a) })
    return byDoctor
  }, [todays])

  return (
    <Layout title={t('opd.title')}>
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard label={t('opd.todaysPatients')} value={todays.length} />
          <StatCard label={t('opd.waitingPatients')} value={waiting.length} />
          <StatCard label={t('opd.inConsultation')} value={inConsultation.length} />
          <StatCard label={t('opd.completedVisits')} value={completed.length} />
        </div>

        <Select value={doctorId} onChange={e => setDoctorId(e.target.value)} className="!w-56">
          <option value="">All doctors</option>
          {state.doctors.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
        </Select>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">{t('opd.appointmentStatus')}</h2>
          <DataTable
            emptyTitle="No OPD patients today"
            columns={[
              { key: 'time', label: t('common.time'), render: r => <span className="font-mono">{r.time}</span> },
              { key: 'patient', label: t('common.patient'), render: r => patientName(r.patientId) },
              { key: 'doctor', label: t('common.doctor'), render: r => doctorName(r.doctorId) },
              { key: 'department', label: t('common.department') },
              { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
              { key: 'actions', label: t('common.actions'), render: r => <AppointmentStatusControl appointment={r} /> },
            ]}
            rows={todays}
          />
        </section>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">{t('opd.doctorQueue')}</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {Object.entries(doctorQueues).map(([docId, appts]) => (
              <div key={docId} className="bg-surface border border-borderc rounded-xl p-4 shadow-card">
                <p className="font-medium text-ink text-sm mb-2">{doctorName(docId)}</p>
                <ul className="flex flex-col divide-y divide-borderc">
                  {appts.map(a => (
                    <li key={a.id} className="py-1.5 flex items-center justify-between text-sm">
                      <span>{a.time} · {patientName(a.patientId)}</span>
                      <Badge status={a.status} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </div>
    </Layout>
  )
}
