import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import StatCard from '../../components/StatCard.jsx'
import { Select, Input, Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { formatDate } from '../../utils/dates.js'

export default function AdminAppointments() {
  const { state } = useActions()
  const navigate = useNavigate()
  const [date, setDate] = useState('')
  const [doctorId, setDoctorId] = useState('')
  const [department, setDepartment] = useState('')

  const departments = [...new Set(state.doctors.map(d => d.department))]

  const filtered = useMemo(() => state.appointments
    .filter(a => !date || a.date === date)
    .filter(a => !doctorId || a.doctorId === doctorId)
    .filter(a => !department || a.department === department)
    .sort((a, b) => new Date(b.scheduledAt || b.date) - new Date(a.scheduledAt || a.date)),
  [state.appointments, date, doctorId, department])

  const byDept = departments.map(d => ({ d, count: state.appointments.filter(a => a.department === d).length }))

  return (
    <Layout title="All Appointments">
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {byDept.map(({ d, count }) => <StatCard key={d} label={d} value={count} />)}
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <Input type="date" value={date} onChange={e => setDate(e.target.value)} className="!w-40" />
          <Select value={doctorId} onChange={e => setDoctorId(e.target.value)} className="!w-48">
            <option value="">All doctors</option>
            {state.doctors.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
          <Select value={department} onChange={e => setDepartment(e.target.value)} className="!w-48">
            <option value="">All departments</option>
            {departments.map(d => <option key={d}>{d}</option>)}
          </Select>
          {(date || doctorId || department) && <Button variant="ghost" onClick={() => { setDate(''); setDoctorId(''); setDepartment('') }}>Clear filters</Button>}
        </div>

        <DataTable
          emptyTitle="No appointments match these filters"
          columns={[
            { key: 'date', label: 'Date', render: r => <span className="font-mono text-xs">{formatDate(r.date)} {r.time}</span> },
            { key: 'patient', label: 'Patient', render: r => state.patients.find(p => p.id === r.patientId)?.name },
            { key: 'doctor', label: 'Doctor', render: r => state.doctors.find(d => d.id === r.doctorId)?.name },
            { key: 'department', label: 'Department' },
            { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
          ]}
          rows={filtered}
          onRowClick={r => navigate(`/admin/patients/${r.patientId}`)}
        />
      </div>
    </Layout>
  )
}
