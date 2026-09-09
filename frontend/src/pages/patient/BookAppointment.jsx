import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import { Field, Select, Input, Textarea, Button } from '../../components/FormField.jsx'
import { useToast } from '../../components/Toast.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import * as appointmentService from '../../api/appointmentService.js'
import { getErrorMessage } from '../../api/errors.js'
import { todayISO } from '../../utils/dates.js'

const SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30']
const APPOINTMENT_TYPES = [
  { value: 'Online', labelKey: 'portal.typeOnline' },
  { value: 'Offline', labelKey: 'portal.typeOffline' },
  { value: 'Walk-in', labelKey: 'portal.typeWalkIn' },
  { value: 'Follow-up', labelKey: 'portal.typeFollowUp' },
]

// Step 14B — real self-booking. Doctors come from GET /appointments/doctors
// (the minimal staff-directory endpoint, already permitted for
// appointments.view). Slot "availability" is no longer computed
// client-side: a patient-scoped caller only ever sees their OWN
// appointments, so there is no way to know another patient's taken slots
// from the frontend — the backend is the sole source of truth for
// conflicts, and its rejection (409/400) is surfaced verbatim on submit.
export default function BookAppointment() {
  const { push } = useToast()
  const { t } = useTranslation()
  const navigate = useNavigate()

  const [loadingDoctors, setLoadingDoctors] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [doctors, setDoctors] = useState([])

  const [department, setDepartment] = useState('')
  const [doctorId, setDoctorId] = useState('')
  const [date, setDate] = useState(todayISO())
  const [time, setTime] = useState('')
  const [appointmentType, setAppointmentType] = useState('Offline')
  const [reason, setReason] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const [confirmed, setConfirmed] = useState(null)

  useEffect(() => {
    (async () => {
      setLoadingDoctors(true)
      setLoadError(null)
      try {
        const list = await appointmentService.listDoctors()
        setDoctors(list)
        const firstDept = list[0]?.department || ''
        setDepartment(firstDept)
      } catch (err) {
        setLoadError(getErrorMessage(err))
      } finally {
        setLoadingDoctors(false)
      }
    })()
  }, [])

  const departments = useMemo(() => [...new Set(doctors.map(d => d.department).filter(Boolean))], [doctors])
  const doctorsInDept = doctors.filter(d => d.department === department)
  const selectedDoctor = doctors.find(d => d._id === doctorId)

  async function handleConfirm(e) {
    e.preventDefault()
    if (!doctorId || !date || !time || !appointmentType) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const appointment = await appointmentService.createPatientAppointment({
        doctorId,
        departmentCode: department || undefined,
        date,
        time,
        appointmentType,
        reason: reason || undefined,
      })
      push(t('portal.appointmentBooked'), 'success')
      setConfirmed(appointment)
    } catch (err) {
      setSubmitError(getErrorMessage(err))
      push(getErrorMessage(err) || t('portal.bookingFailed'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  if (loadingDoctors) return <Layout title={t('pageTitles.bookAppointment')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (loadError) {
    return (
      <Layout title={t('pageTitles.bookAppointment')}>
        <p className="text-sm text-danger mb-3">{loadError}</p>
        <Button variant="secondary" onClick={() => window.location.reload()}>{t('portal.retry')}</Button>
      </Layout>
    )
  }

  if (confirmed) {
    return (
      <Layout title={t('pageTitles.bookAppointment')}>
        <div className="bg-surface border border-borderc rounded-xl p-6 shadow-card text-center max-w-md mx-auto">
          <p className="font-display text-lg font-semibold text-ink mb-2">Appointment Requested</p>
          <p className="text-sm text-muted mb-5">{selectedDoctor?.name} · {department}<br />{confirmed.date} at {confirmed.time}</p>
          <div className="flex justify-center gap-2">
            <Button onClick={() => navigate('/patient/appointments')}>{t('portal.viewMyAppointments')}</Button>
            <Button variant="secondary" onClick={() => { setConfirmed(null); setDoctorId(''); setTime(''); setReason('') }}>{t('portal.bookAnother')}</Button>
          </div>
        </div>
      </Layout>
    )
  }

  return (
    <Layout title={t('pageTitles.bookNewAppointment')}>
      <form onSubmit={handleConfirm} className="max-w-xl flex flex-col gap-4">
        <Field label="Department" required>
          <Select value={department} onChange={e => { setDepartment(e.target.value); setDoctorId('') }}>
            {departments.map(d => <option key={d}>{d}</option>)}
          </Select>
        </Field>
        <Field label="Doctor" required>
          <Select required value={doctorId} onChange={e => setDoctorId(e.target.value)}>
            <option value="">{t('portal.selectDoctor')}</option>
            {doctorsInDept.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
          </Select>
        </Field>
        <Field label={t('portal.appointmentType')} required>
          <Select required value={appointmentType} onChange={e => setAppointmentType(e.target.value)}>
            {APPOINTMENT_TYPES.map(o => <option key={o.value} value={o.value}>{t(o.labelKey)}</option>)}
          </Select>
        </Field>
        <Field label="Date" required>
          <Input type="date" required min={todayISO()} value={date} onChange={e => setDate(e.target.value)} />
        </Field>
        <Field label="Time" required>
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
            {SLOTS.map(s => (
              <button
                key={s} type="button" onClick={() => setTime(s)}
                className={
                  "text-xs font-medium py-2 rounded-lg border transition-colors " +
                  (time === s ? 'border-brand bg-brand text-white' : 'border-borderc text-ink hover:border-brand')
                }
              >
                {s}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Reason for Visit">
          <Textarea rows={3} value={reason} onChange={e => setReason(e.target.value)} placeholder="Briefly describe why you'd like to see the doctor…" />
        </Field>
        {submitError && <p className="text-sm text-danger">{submitError}</p>}
        <Button type="submit" disabled={!doctorId || !time || submitting} className="self-start">
          {submitting ? t('common.loading') : 'Confirm Appointment'}
        </Button>
      </form>
    </Layout>
  )
}
