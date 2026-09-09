import React, { useState } from 'react'
import * as appointmentService from '../api/appointmentService.js'
import { getErrorMessage } from '../api/errors.js'
import { useToast } from './Toast.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Button } from './FormField.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'

export default function RescheduleModal({ open, onClose, appointment, onRescheduled }) {
  const { t } = useTranslation()
  const { push } = useToast()
  const [date, setDate] = useState(appointment?.date || '')
  const [time, setTime] = useState(appointment?.time || '')
  const [submitting, setSubmitting] = useState(false)

  if (!appointment) return null

  async function handleSubmit(e) {
    e.preventDefault()
    if (!date || !time) return
    setSubmitting(true)
    try {
      const updated = await appointmentService.rescheduleAppointment(appointment._id, { date, time })
      push(`Appointment rescheduled to ${date} ${time}.`, 'success')
      onRescheduled?.(updated)
      onClose()
    } catch (err) {
      push(getErrorMessage(err), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Reschedule Appointment">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="New Date" required><Input type="date" required value={date} onChange={e => setDate(e.target.value)} /></Field>
          <Field label="New Time" required><Input type="time" required value={time} onChange={e => setTime(e.target.value)} /></Field>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Confirm Reschedule'}</Button>
        </div>
      </form>
    </Modal>
  )
}
