import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import EmptyState from '../../components/EmptyState.jsx'
import { Button } from '../../components/FormField.jsx'
import RefreshButton from '../../components/RefreshButton.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { useToast } from '../../components/Toast.jsx'
import * as appointmentService from '../../api/appointmentService.js'
import { getErrorMessage } from '../../api/errors.js'
import { todayISO, formatDate, relativeFromNow } from '../../utils/dates.js'

const CLOSED = ['Completed', 'Cancelled', 'No-show']

export default function PatientAppointments() {
  const { t } = useTranslation()
  const { push } = useToast()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [appointments, setAppointments] = useState([])
  const [cancellingId, setCancellingId] = useState(null)
  const [, setTick] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { items } = await appointmentService.getMyAppointments()
      setAppointments(items)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    const tick = setInterval(() => setTick(v => v + 1), 30000)
    return () => clearInterval(tick)
  }, [])

  async function handleCancel(id) {
    if (!window.confirm(t('portal.cancelConfirm'))) return
    setCancellingId(id)
    try {
      await appointmentService.cancelAppointment(id)
      push(t('portal.appointmentCancelled'), 'success')
      await load()
    } catch (err) {
      push(getErrorMessage(err) || t('portal.cancelFailed'), 'error')
    } finally {
      setCancellingId(null)
    }
  }

  if (loading) return <Layout title={t('pageTitles.myAppointments')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('pageTitles.myAppointments')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </Layout>
    )
  }

  const today = todayISO()
  const sorted = [...appointments].sort((a, b) => new Date(b.scheduledAt || b.date) - new Date(a.scheduledAt || a.date))

  function countdownFor(a) {
    if (a.status === 'In Consultation') return { label: 'Appointment Started', tone: 'saffron' }
    if (['Arrived', 'Waiting'].includes(a.status)) return { label: 'Waiting for Consultation', tone: 'warning' }
    if (a.date < today || CLOSED.includes(a.status)) return null
    return { label: `Starts ${relativeFromNow(a.scheduledAt || `${a.date}T${a.time}`)}`, tone: 'brand' }
  }

  return (
    <Layout title={t('pageTitles.myAppointments')}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Button className="self-start" onClick={() => navigate('/patient/book')}>+ Book New Appointment</Button>
          <RefreshButton onRefresh={load} />
        </div>

        {sorted.length === 0 ? (
          <EmptyState title={t('portal.noAppointments')} description={t('portal.bookFirstAppointment')} />
        ) : (
          <div className="flex flex-col gap-3">
            {sorted.map(a => {
              const countdown = countdownFor(a)
              const cancellable = a.status !== 'Cancelled' && a.status !== 'Completed' && a.status !== 'No-show'
              return (
                <div key={a._id} className="bg-surface border border-borderc rounded-xl p-4 shadow-card flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-ink text-sm">{a.doctorId?.name || t('portal.attendingPhysician')}{a.departmentCode ? ` · ${a.departmentCode}` : ''}</p>
                    <p className="text-xs text-muted mt-0.5">{formatDate(a.date)} at {a.time}{a.reason ? ` — ${a.reason}` : ''}</p>
                    {countdown && <p className={`text-xs font-medium mt-1 ${countdown.tone === 'warning' ? 'text-warning' : countdown.tone === 'saffron' ? 'text-saffron-dark' : 'text-brand-dark'}`}>{countdown.label}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge status={a.status} />
                    {cancellable && (
                      <Button variant="ghost" disabled={cancellingId === a._id} onClick={() => handleCancel(a._id)}>
                        {t('portal.cancelAppointment')}
                      </Button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </Layout>
  )
}
