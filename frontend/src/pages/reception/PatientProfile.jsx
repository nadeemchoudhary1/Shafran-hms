import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import AppointmentFormModal from '../../components/AppointmentFormModal.jsx'
import { Button } from '../../components/FormField.jsx'
import * as patientService from '../../api/patientService.js'
import * as appointmentService from '../../api/appointmentService.js'
import { getErrorMessage } from '../../api/errors.js'
import { formatDate } from '../../utils/dates.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { translateGender } from '../../utils/enumLabels.js'

export default function ReceptionPatientProfile() {
  const { t } = useTranslation()
  const { id } = useParams()
  const navigate = useNavigate()
  const [apptOpen, setApptOpen] = useState(false)
  const [patient, setPatient] = useState(null)
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    Promise.all([
      patientService.getPatient(id),
      appointmentService.listAppointments({ patientId: id, limit: 50 }),
    ])
      .then(([p, appts]) => {
        if (cancelled) return
        setPatient(p)
        setAppointments(appts.items)
      })
      .catch(err => { if (!cancelled) setError(getErrorMessage(err)) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [id, refreshKey])

  if (loading) {
    return <Layout title={t('pageTitles.patient')}><div className="bg-surface border border-borderc rounded-xl p-10 text-center text-sm text-muted">Loading patient…</div></Layout>
  }

  if (error) {
    return (
      <Layout title={t('pageTitles.patient')}>
        <div className="bg-danger-tint border border-danger/25 rounded-xl p-5 text-sm text-danger flex items-center justify-between gap-3">
          <span>{error}</span>
          <Button variant="secondary" onClick={() => setRefreshKey(k => k + 1)}>{t('common.retry')}</Button>
        </div>
      </Layout>
    )
  }

  if (!patient) {
    return <Layout title={t('pageTitles.patientNotFound')}><p className="text-sm text-muted">No patient found for id {id}.</p></Layout>
  }

  return (
    <Layout title={`Patient — ${patient.name}`}>
      <Button variant="ghost" onClick={() => navigate('/reception/patients')} className="mb-4 !px-0">← Back to Patients</Button>

      <div className="flex flex-col gap-6">
        <section className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 mb-1">
                <h2 className="font-display text-xl font-semibold text-ink">{patient.name}</h2>
                <Badge status={patient.status} />
              </div>
              <p className="text-sm text-muted font-mono">{patient.mrn}</p>
            </div>
            <Button onClick={() => setApptOpen(true)}>+ Create Appointment</Button>
          </div>
          <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-3 mt-5 text-sm">
            <Fact label="Gender" value={translateGender(t, patient.gender)} />
            <Fact label="Department" value={patient.departmentCode} />
            <Fact label="Nationality" value={patient.nationality} />
            <Fact label="Language" value={patient.preferredLanguage} />
            <Fact label="Phone" value={patient.phone} mono />
            <Fact label="Email" value={patient.email} />
            <Fact label="Emergency Contact" value={patient.emergencyContact} />
            <Fact label="Registered" value={formatDate(patient.createdAt)} />
          </dl>
        </section>

        <section className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
          <h3 className="font-display text-base font-semibold text-ink mb-3">Appointment History</h3>
          {appointments.length === 0 ? (
            <p className="text-sm text-muted">No appointments yet.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-borderc">
              {appointments.map(a => (
                <li key={a._id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <span>{formatDate(a.date)} · {a.time} — {a.reason || a.appointmentType}{a.doctorId?.name ? ` · ${a.doctorId.name}` : ''}</span>
                  <Badge status={a.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <AppointmentFormModal
        open={apptOpen}
        onClose={() => setApptOpen(false)}
        patient={{ _id: patient._id, name: patient.name, mrn: patient.mrn }}
        onCreated={() => setRefreshKey(k => k + 1)}
      />
    </Layout>
  )
}

function Fact({ label, value, mono }) {
  return (
    <div>
      <dt className="text-xs text-muted uppercase tracking-wide mb-0.5">{label}</dt>
      <dd className={`text-ink ${mono ? 'font-mono text-xs' : ''}`}>{value || '—'}</dd>
    </div>
  )
}
