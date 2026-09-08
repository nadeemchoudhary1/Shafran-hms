import React from 'react'
import { formatDateTime } from '../utils/dates.js'

// The "Saffron Thread" — the signature visual motif reused across the Doctor's
// patient timeline, the Patient's own history, and the Admin workflow view.
// events: [{ title, subtitle?, at, tone? }]
export default function Timeline({ events }) {
  if (!events.length) return <p className="text-sm text-muted">No activity recorded yet.</p>
  return (
    <div className="saffron-thread flex flex-col gap-5 pl-9">
      {events.map((e, i) => (
        <div key={i} className="saffron-node relative">
          <span
            className="absolute -left-9 top-0.5 w-3.5 h-3.5 rounded-full border-2 border-surface"
            style={{ background: e.tone === 'success' ? '#1E8E5A' : e.tone === 'warning' ? '#B7791F' : '#D8972B' }}
            aria-hidden
          />
          <p className="text-sm font-medium text-ink leading-tight">{e.title}</p>
          {e.subtitle && <p className="text-sm text-muted mt-0.5">{e.subtitle}</p>}
          <p className="text-xs text-muted mt-1 font-mono">{formatDateTime(e.at)}</p>
        </div>
      ))}
    </div>
  )
}
