import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import AppointmentStatusControl from '../../components/AppointmentStatusControl.jsx'
import { Input, Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import { formatDate } from '../../utils/dates.js'

export default function DoctorAppointments() {
  const { currentUser } = useAuth()
  const { state } = useActions()
  const navigate = useNavigate()
  const [date, setDate] = useState('')

  const mine = useMemo(() => state.appointments
    .filter(a => a.doctorId === currentUser.id)
    .filter(a => !date || a.date === date)
    .sort((a, b) => new Date(b.scheduledAt || b.date) - new Date(a.scheduledAt || a.date)),
  [state.appointments, currentUser.id, date])

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }

  return (
    <Layout title="My Schedule">
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Input type="date" value={date} onChange={e => setDate(e.target.value)} className="!w-40" />
          {date && <Button variant="ghost" onClick={() => setDate('')}>Clear</Button>}
        </div>
        <DataTable
          emptyTitle="No appointments"
          columns={[
            { key: 'date', label: 'Date', render: r => <span className="font-mono text-xs">{formatDate(r.date)} {r.time}</span> },
            { key: 'patient', label: 'Patient', render: r => patientName(r.patientId) },
            { key: 'reason', label: 'Reason' },
            { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
            { key: 'actions', label: 'Actions', render: r => <AppointmentStatusControl appointment={r} /> },
          ]}
          rows={mine}
          onRowClick={r => navigate(`/doctor/patients/${r.patientId}?appointmentId=${r.id}`)}
        />
      </div>
    </Layout>
  )
}
