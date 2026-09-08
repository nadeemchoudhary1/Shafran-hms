import React, { useState } from 'react'
import * as appointmentService from '../api/appointmentService.js'
import { getErrorMessage } from '../api/errors.js'
import { useToast } from './Toast.jsx'

// Mirrors backend/src/config/appointmentStatus.js's APPOINTMENT_STATUS_TRANSITIONS
// exactly, purely to decide which buttons to *show* — the backend
// remains the actual authority and can still reject a transition (e.g.
// a concurrent update already moved the appointment on), in which case
// the error toast surfaces whatever the backend rejected it with rather
// than pretending the change succeeded (§7/§10/§29).
const FLOW = {
  Requested: ['Confirmed', 'Cancelled'],
  Confirmed: ['Arrived', 'Cancelled', 'No-show'],
  Arrived: ['Waiting'],
  Waiting: ['In Consultation'],
  'In Consultation': ['Completed'],
  Completed: [],
  Cancelled: [],
  'No-show': [],
}

export default function AppointmentStatusControl({ appointment, onChanged, compact }) {
  const { push } = useToast()
  const [busy, setBusy] = useState(false)
  const nextOptions = FLOW[appointment.status] || []

  if (!nextOptions.length) return null

  async function handleClick(next) {
    setBusy(true)
    try {
      const updated = await appointmentService.updateAppointmentStatus(appointment._id, next)
      push(`Appointment marked "${next}".`, 'success')
      onChanged?.(updated)
    } catch (err) {
      push(getErrorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap gap-1.5" onClick={e => e.stopPropagation()}>
      {nextOptions.map(next => (
        <button
          key={next}
          disabled={busy}
          onClick={() => handleClick(next)}
          className={"text-xs font-medium px-2.5 py-1.5 rounded-md border transition-colors disabled:opacity-50 " +
            (next === 'Cancelled' || next === 'No-show'
              ? 'border-danger/30 text-danger hover:bg-danger-tint'
              : 'border-brand/30 text-brand-dark hover:bg-brand-tint')}
        >
          Mark {next}
        </button>
      ))}
    </div>
  )
}
