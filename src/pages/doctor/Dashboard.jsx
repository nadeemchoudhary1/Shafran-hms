import React from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import StatCard from '../../components/StatCard.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import { todayISO, formatTime } from '../../utils/dates.js'

export default function DoctorDashboard() {
  const { currentUser } = useAuth()
  const { state } = useActions()
  const navigate = useNavigate()
  const today = todayISO()

  const mine = state.appointments.filter(a => a.doctorId === currentUser.id)
  const todays = mine.filter(a => a.date === today).sort((a, b) => a.time.localeCompare(b.time))
  const upcoming = mine.filter(a => a.date > today)
  const waiting = todays.filter(a => a.status === 'Waiting' || a.status === 'Arrived')
  const inConsult = todays.filter(a => a.status === 'In Consultation')
  const completed = todays.filter(a => a.status === 'Completed')
  const followUps = state.consultations.filter(c => c.doctorId === currentUser.id && c.followUpDate >= today)
  const myPatientIds = [...new Set(state.patients.filter(p => p.doctorId === currentUser.id).map(p => p.id))]
  const recentPatients = state.patients.filter(p => myPatientIds.includes(p.id)).slice(0, 5)

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }

  return (
    <Layout title={`Dr. ${currentUser.name.replace('Dr. ', '')} — Overview`}>
      <div className="flex flex-col gap-6">
        <p className="text-sm text-muted">Today's schedule for {currentUser.department}.</p>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <StatCard label="Today's Appointments" value={todays.length} />
          <StatCard label="Waiting" value={waiting.length} />
          <StatCard label="In Consultation" value={inConsult.length} />
          <StatCard label="Completed Today" value={completed.length} />
          <StatCard label="Follow-ups Due" value={followUps.length} />
        </div>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">Today's Appointments</h2>
          <DataTable
            emptyTitle="No appointments today"
            columns={[
              { key: 'time', label: 'Time', render: r => <span className="font-mono">{r.time}</span> },
              { key: 'patient', label: 'Patient', render: r => patientName(r.patientId) },
              { key: 'mrn', label: 'MRN', render: r => <span className="font-mono text-xs">{r.patientId}</span> },
              { key: 'reason', label: 'Reason' },
              { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
            ]}
            rows={todays}
            onRowClick={r => navigate(`/doctor/patients/${r.patientId}?appointmentId=${r.id}`)}
          />
        </section>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">Recent Patients</h2>
          <DataTable
            emptyTitle="No patients yet"
            columns={[
              { key: 'id', label: 'MRN', render: r => <span className="font-mono">{r.id}</span> },
              { key: 'name', label: 'Name' },
              { key: 'age', label: 'Age' },
              { key: 'department', label: 'Department' },
            ]}
            rows={recentPatients}
            onRowClick={r => navigate(`/doctor/patients/${r.id}`)}
          />
        </section>
      </div>
    </Layout>
  )
}
