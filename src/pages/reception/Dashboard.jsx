import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import StatCard from '../../components/StatCard.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import Modal from '../../components/Modal.jsx'
import PatientSearchOrRegister from '../../components/PatientSearchOrRegister.jsx'
import { Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { todayISO, formatTime } from '../../utils/dates.js'

export default function ReceptionDashboard() {
  const { state } = useActions()
  const navigate = useNavigate()
  const [registerOpen, setRegisterOpen] = useState(false)
  const today = todayISO()

  const todays = state.appointments.filter(a => a.date === today)
  const waiting = todays.filter(a => a.status === 'Waiting' || a.status === 'Arrived')
  const completed = todays.filter(a => a.status === 'Completed')
  const cancelled = todays.filter(a => a.status === 'Cancelled')
  const noShow = todays.filter(a => a.status === 'No-show')
  const newPatients = state.patients.filter(p => p.registeredAt.slice(0, 10) === today)
  const recentRegistrations = [...state.patients].sort((a, b) => new Date(b.registeredAt) - new Date(a.registeredAt)).slice(0, 5)

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }
  function doctorName(id) { return state.doctors.find(d => d.id === id)?.name || '—' }

  return (
    <Layout title="Reception — Overview">
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">Front desk workspace for today, {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}.</p>
          <Button onClick={() => setRegisterOpen(true)}>+ Register New Patient</Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard label="Today's Appointments" value={todays.length} />
          <StatCard label="New Patients" value={newPatients.length} />
          <StatCard label="Waiting" value={waiting.length} />
          <StatCard label="Completed" value={completed.length} />
          <StatCard label="Cancelled" value={cancelled.length} />
          <StatCard label="No-shows" value={noShow.length} />
        </div>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">Today's Appointments</h2>
          <DataTable
            emptyTitle="No appointments today"
            columns={[
              { key: 'time', label: 'Time', render: r => <span className="font-mono">{r.time}</span> },
              { key: 'patient', label: 'Patient', render: r => patientName(r.patientId) },
              { key: 'doctor', label: 'Doctor', render: r => doctorName(r.doctorId) },
              { key: 'department', label: 'Department' },
              { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
            ]}
            rows={todays}
            onRowClick={r => navigate(`/reception/patients/${r.patientId}`)}
          />
        </section>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">Recent Registrations</h2>
          <DataTable
            emptyTitle="No registrations yet"
            columns={[
              { key: 'id', label: 'MRN', render: r => <span className="font-mono">{r.id}</span> },
              { key: 'name', label: 'Name' },
              { key: 'department', label: 'Department' },
              { key: 'registeredAt', label: 'Registered', render: r => formatTime(r.registeredAt) },
            ]}
            rows={recentRegistrations}
            onRowClick={r => navigate(`/reception/patients/${r.id}`)}
          />
        </section>
      </div>

      <Modal open={registerOpen} onClose={() => setRegisterOpen(false)} title="Register New Patient" wide>
        <PatientSearchOrRegister onDone={() => setRegisterOpen(false)} />
      </Modal>
    </Layout>
  )
}
