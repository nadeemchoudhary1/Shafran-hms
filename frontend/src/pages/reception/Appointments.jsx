import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import AppointmentStatusControl from '../../components/AppointmentStatusControl.jsx'
import AppointmentFormModal from '../../components/AppointmentFormModal.jsx'
import RescheduleModal from '../../components/RescheduleModal.jsx'
import { Button, Select, Input } from '../../components/FormField.jsx'
import * as appointmentService from '../../api/appointmentService.js'
import { getErrorMessage } from '../../api/errors.js'
import { formatDate } from '../../utils/dates.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

const CLOSED_STATUSES = ['Completed', 'Cancelled', 'No-show']

export default function ReceptionAppointments() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [date, setDate] = useState('')
  const [doctorId, setDoctorId] = useState('')
  const [doctors, setDoctors] = useState([])
  const [createOpen, setCreateOpen] = useState(false)
  const [rescheduling, setRescheduling] = useState(null)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    appointmentService.listDoctors().then(setDoctors).catch(() => setDoctors([]))
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    appointmentService.listAppointments({ date: date || undefined, doctorId: doctorId || undefined, limit: 100 })
      .then(result => { if (!cancelled) setItems(result.items) })
      .catch(err => { if (!cancelled) setError(getErrorMessage(err)) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [date, doctorId, refreshKey])

  // Status/reschedule mutations don't return populated patient/doctor
  // names (only the list endpoint does, via ?populate=true — see
  // backend/src/services/appointmentService.js) — a full refetch is
  // simpler and safer than merging a partially-shaped object into state.
  function refetch() {
    setRefreshKey(k => k + 1)
  }

  return (
    <Layout title={t('pageTitles.appointments')}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Input type="date" value={date} onChange={e => setDate(e.target.value)} className="!w-40" />
            <Select value={doctorId} onChange={e => setDoctorId(e.target.value)} className="!w-48">
              <option value="">All doctors</option>
              {doctors.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
            {(date || doctorId) && (
              <Button variant="ghost" onClick={() => { setDate(''); setDoctorId('') }}>Clear filters</Button>
            )}
          </div>
          <Button onClick={() => setCreateOpen(true)}>+ Create Appointment</Button>
        </div>

        {error ? (
          <div className="bg-danger-tint border border-danger/25 rounded-xl p-5 text-sm text-danger flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" onClick={() => setRefreshKey(k => k + 1)}>{t('common.retry')}</Button>
          </div>
        ) : loading ? (
          <div className="bg-surface border border-borderc rounded-xl p-10 text-center text-sm text-muted">Loading appointments…</div>
        ) : (
          <DataTable
            emptyTitle="No appointments match these filters"
            keyField="_id"
            columns={[
              { key: 'date', label: 'Date', render: r => <span className="font-mono text-xs">{formatDate(r.date)} {r.time}</span> },
              { key: 'patient', label: 'Patient', render: r => r.patientId?.name || '—' },
              { key: 'doctor', label: 'Doctor', render: r => r.doctorId?.name || '—' },
              { key: 'appointmentType', label: 'Type' },
              { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
              {
                key: 'actions', label: 'Actions', render: r => (
                  <div className="flex flex-wrap items-center gap-1.5" onClick={e => e.stopPropagation()}>
                    <AppointmentStatusControl appointment={r} onChanged={refetch} />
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
            rows={items}
            onRowClick={r => navigate(`/reception/patients/${r.patientId?._id || r.patientId}`)}
          />
        )}
      </div>
      <AppointmentFormModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={() => setRefreshKey(k => k + 1)} />
      <RescheduleModal
        open={!!rescheduling}
        onClose={() => setRescheduling(null)}
        appointment={rescheduling}
        onRescheduled={() => { refetch(); setRescheduling(null) }}
      />
    </Layout>
  )
}
