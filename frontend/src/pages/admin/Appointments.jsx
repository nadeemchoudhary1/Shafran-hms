import React, { useCallback, useEffect, useMemo, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import StatCard from '../../components/StatCard.jsx'
import { Select, Input, Button } from '../../components/FormField.jsx'
import * as appointmentService from '../../api/appointmentService.js'
import { getErrorMessage } from '../../api/errors.js'
import { formatDate } from '../../utils/dates.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Step 16 production-acceptance audit — this page was still reading the
// mock demo store (state.appointments/state.doctors), so it always
// showed fabricated rows to admins in production. Now wired to the same
// real appointmentService already used by reception/Appointments.jsx.
// No row click: /admin/patients/:id renders the still-mock
// PatientActivity.jsx (explicitly out of scope, see Step 14J and Step
// 16 reports) — routing a real patient id into that mock lookup would
// only produce a blank page.
export default function AdminAppointments() {
  const { t } = useTranslation()
  const [date, setDate] = useState('')
  const [doctorId, setDoctorId] = useState('')
  const [doctors, setDoctors] = useState([])
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    appointmentService.listDoctors().then(setDoctors).catch(() => setDoctors([]))
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await appointmentService.listAppointments({ date: date || undefined, doctorId: doctorId || undefined, limit: 100 })
      setItems(result.items)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [date, doctorId])

  useEffect(() => { load() }, [load])

  const departments = [...new Set(doctors.map(d => d.department).filter(Boolean))]
  const byDept = useMemo(() => departments.map(d => ({ d, count: items.filter(a => a.departmentCode === d).length })), [departments, items])

  return (
    <Layout title={t('pageTitles.allAppointments')}>
      <div className="flex flex-col gap-5">
        {byDept.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {byDept.map(({ d, count }) => <StatCard key={d} label={d} value={count} />)}
          </div>
        )}

        <div className="flex flex-wrap items-end gap-2">
          <Input type="date" value={date} onChange={e => setDate(e.target.value)} className="!w-40" />
          <Select value={doctorId} onChange={e => setDoctorId(e.target.value)} className="!w-48">
            <option value="">All doctors</option>
            {doctors.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
          </Select>
          {(date || doctorId) && <Button variant="ghost" onClick={() => { setDate(''); setDoctorId('') }}>Clear filters</Button>}
        </div>

        {error ? (
          <div className="bg-danger-tint border border-danger/25 rounded-xl p-5 text-sm text-danger flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" onClick={load}>{t('common.retry')}</Button>
          </div>
        ) : loading ? (
          <div className="bg-surface border border-borderc rounded-xl p-10 text-center text-sm text-muted">Loading appointments…</div>
        ) : (
          <DataTable
            keyField="_id"
            emptyTitle="No appointments match these filters"
            columns={[
              { key: 'date', label: 'Date', render: r => <span className="font-mono text-xs">{formatDate(r.date)} {r.time}</span> },
              { key: 'patient', label: 'Patient', render: r => r.patientId?.name || '—' },
              { key: 'doctor', label: 'Doctor', render: r => r.doctorId?.name || '—' },
              { key: 'department', label: 'Department', render: r => r.departmentCode || '—' },
              { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
            ]}
            rows={items}
          />
        )}
      </div>
    </Layout>
  )
}
