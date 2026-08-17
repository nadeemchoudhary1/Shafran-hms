import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import AppointmentStatusControl from '../../components/AppointmentStatusControl.jsx'
import AppointmentFormModal from '../../components/AppointmentFormModal.jsx'
import RescheduleModal from '../../components/RescheduleModal.jsx'
import { Button, Select, Input } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { formatDate } from '../../utils/dates.js'

const CLOSED_STATUSES = ['Completed', 'Cancelled', 'No-show']

export default function ReceptionAppointments() {
  const { state } = useActions()
  const navigate = useNavigate()
  const [date, setDate] = useState('')
  const [doctorId, setDoctorId] = useState('')
  const [department, setDepartment] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [rescheduling, setRescheduling] = useState(null)

  const departments = [...new Set(state.doctors.map(d => d.department))]

  const filtered = useMemo(() => {
    return state.appointments
      .filter(a => !date || a.date === date)
      .filter(a => !doctorId || a.doctorId === doctorId)
      .filter(a => !department || a.department === department)
      .sort((a, b) => new Date(b.scheduledAt || b.date) - new Date(a.scheduledAt || a.date))
  }, [state.appointments, date, doctorId, department])

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }
  function doctorName(id) { return state.doctors.find(d => d.id === id)?.name || '—' }

  return (
    <Layout title="Appointments">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Input type="date" value={date} onChange={e => setDate(e.target.value)} className="!w-40" />
            <Select value={doctorId} onChange={e => setDoctorId(e.target.value)} className="!w-48">
              <option value="">All doctors</option>
              {state.doctors.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
            <Select value={department} onChange={e => setDepartment(e.target.value)} className="!w-48">
              <option value="">All departments</option>
              {departments.map(d => <option key={d}>{d}</option>)}
            </Select>
            {(date || doctorId || department) && (
              <Button variant="ghost" onClick={() => { setDate(''); setDoctorId(''); setDepartment('') }}>Clear filters</Button>
            )}
          </div>
          <Button onClick={() => setCreateOpen(true)}>+ Create Appointment</Button>
        </div>

        <DataTable
          emptyTitle="No appointments match these filters"
          columns={[
            { key: 'date', label: 'Date', render: r => <span className="font-mono text-xs">{formatDate(r.date)} {r.time}</span> },
            { key: 'patient', label: 'Patient', render: r => patientName(r.patientId) },
            { key: 'doctor', label: 'Doctor', render: r => doctorName(r.doctorId) },
            { key: 'department', label: 'Department' },
            { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
            {
              key: 'actions', label: 'Actions', render: r => (
                <div className="flex flex-wrap items-center gap-1.5" onClick={e => e.stopPropagation()}>
                  <AppointmentStatusControl appointment={r} />
                  {!CLOSED_STATUSES.includes(r.status) && (
                    <button
                      onClick={() => setRescheduling(r)}
                      className="text-xs font-medium px-2.5 py-1.5 rounded-md border border-borderc text-muted hover:bg-base"
                    >
                      Reschedule
                    </button>
                  )}
                </div>
              ),
            },
          ]}
          rows={filtered}
          onRowClick={r => navigate(`/reception/patients/${r.patientId}`)}
        />
      </div>
      <AppointmentFormModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <RescheduleModal open={!!rescheduling} onClose={() => setRescheduling(null)} appointment={rescheduling} />
    </Layout>
  )
}
