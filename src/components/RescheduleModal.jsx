import React, { useState } from 'react'
import { useActions } from '../demo/store/actions.js'
import { useToast } from './Toast.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Button } from './FormField.jsx'

export default function RescheduleModal({ open, onClose, appointment }) {
  const { rescheduleAppointment } = useActions()
  const { push } = useToast()
  const [date, setDate] = useState(appointment?.date || '')
  const [time, setTime] = useState(appointment?.time || '')

  if (!appointment) return null

  function handleSubmit(e) {
    e.preventDefault()
    if (!date || !time) return
    rescheduleAppointment(appointment.id, date, time)
    push(`Appointment rescheduled to ${date} ${time}.`, 'success')
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title="Reschedule Appointment">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="New Date" required><Input type="date" required value={date} onChange={e => setDate(e.target.value)} /></Field>
          <Field label="New Time" required><Input type="time" required value={time} onChange={e => setTime(e.target.value)} /></Field>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Confirm Reschedule</Button>
        </div>
      </form>
    </Modal>
  )
}
