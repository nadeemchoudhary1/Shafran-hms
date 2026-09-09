import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import AppointmentStatusControl from '../../components/AppointmentStatusControl.jsx'
import { Input, Button } from '../../components/FormField.jsx'
import * as appointmentService from '../../api/appointmentService.js'
import { getErrorMessage } from '../../api/errors.js'
import { formatDate } from '../../utils/dates.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Step 14C — real backend data only. `listAppointments` auto-scopes a
// doctor-role caller to their own appointments server-side; the date
// filter is passed straight through as a query param (server-side
// filtering), never fetched-then-filtered client-side.
export default function DoctorAppointments() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [date, setDate] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [items, setItems] = useState([])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await appointmentService.listAppointments({ date: date || undefined, limit: 100 })
      setItems(result.items || [])
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [date])

  useEffect(() => { load() }, [load])

  const sorted = [...items].sort((a, b) => new Date(b.scheduledAt || b.date) - new Date(a.scheduledAt || a.date))

  return (
    <Layout title={t('pageTitles.mySchedule')}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Input type="date" value={date} onChange={e => setDate(e.target.value)} className="!w-40" />
          {date && <Button variant="ghost" onClick={() => setDate('')}>Clear</Button>}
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
            emptyTitle="No appointments"
            columns={[
              { key: 'date', label: 'Date', render: r => <span className="font-mono text-xs">{formatDate(r.date)} {r.time}</span> },
              { key: 'patient', label: 'Patient', render: r => r.patientId?.name || '—' },
              { key: 'mrn', label: 'MRN', render: r => <span className="font-mono text-xs">{r.patientId?.mrn || '—'}</span> },
              { key: 'reason', label: 'Reason', render: r => r.reason || '—' },
              { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
              { key: 'actions', label: 'Actions', render: r => <AppointmentStatusControl appointment={r} onChanged={load} /> },
            ]}
            rows={sorted}
            onRowClick={r => navigate(`/doctor/patients/${r.patientId?._id}?appointmentId=${r._id}`)}
          />
        )}
      </div>
    </Layout>
  )
}
