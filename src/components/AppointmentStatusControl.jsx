import React from 'react'
import { useActions } from '../demo/store/actions.js'
import { useToast } from './Toast.jsx'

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

export default function AppointmentStatusControl({ appointment, compact }) {
  const { updateAppointmentStatus } = useActions()
  const { push } = useToast()
  const nextOptions = FLOW[appointment.status] || []

  if (!nextOptions.length) return null

  return (
    <div className="flex flex-wrap gap-1.5" onClick={e => e.stopPropagation()}>
      {nextOptions.map(next => (
        <button
          key={next}
          onClick={() => { updateAppointmentStatus(appointment.id, next); push(`Appointment marked "${next}".`, 'success') }}
          className={"text-xs font-medium px-2.5 py-1.5 rounded-md border transition-colors " +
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
