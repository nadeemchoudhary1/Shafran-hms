import React from 'react'
import Modal from './Modal.jsx'
import Badge from './Badge.jsx'
import { useActions } from '../demo/store/actions.js'
import { buildVisitStages } from '../utils/visits.js'
import { formatDate, formatDateTime } from '../utils/dates.js'

const STAGE_DOT = { done: '#1E8E5A', pending: '#B7791F', skipped: '#94A3B8' }

// Read-only stage-by-stage breakdown of a single visit — see blueprint §12.
// Used by both Admin and Doctor so historical visits render identically and
// stay non-editable everywhere except the live consultation/lab/Rx modals.
export default function VisitDetailModal({ open, onClose, visit }) {
  const { state } = useActions()
  if (!visit) return null
  const stages = buildVisitStages(visit, state)

  return (
    <Modal open={open} onClose={onClose} title={`Visit #${visit.visitNumber} — ${formatDate(visit.date)}`} wide>
      <div className="flex items-center gap-2 mb-5 flex-wrap">
        <Badge status={visit.status} />
        {visit.treatmentResponse && <Badge status={visit.treatmentResponse} />}
        <span className="text-xs text-muted">{visit.type} · {visit.department}</span>
      </div>

      <div className="flex flex-col gap-4 pl-9 relative">
        <div className="absolute left-[13px] top-2 bottom-2 w-px bg-borderc" aria-hidden />
        {stages.map(s => (
          <div key={s.key} className="relative">
            <span
              className="absolute -left-9 top-0.5 w-3.5 h-3.5 rounded-full border-2 border-surface"
              style={{ background: STAGE_DOT[s.status] }}
              aria-hidden
            />
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <p className="text-sm font-medium text-ink">{s.label}</p>
              <span className={
                "text-[11px] font-semibold uppercase tracking-wide " +
                (s.status === 'done' ? 'text-success' : s.status === 'pending' ? 'text-warning' : 'text-muted')
              }>
                {s.status === 'done' ? 'Completed' : s.status === 'pending' ? 'Pending' : 'Not applicable'}
              </span>
            </div>
            <p className="text-sm text-muted mt-0.5">{s.detail}</p>
            <p className="text-xs text-muted mt-1 flex flex-wrap gap-x-3 font-mono">
              {s.at && <span>{formatDateTime(s.at)}</span>}
              {s.staff && <span>· {s.staff}</span>}
              {s.department && <span>· {s.department}</span>}
            </p>
          </div>
        ))}
      </div>
    </Modal>
  )
}
