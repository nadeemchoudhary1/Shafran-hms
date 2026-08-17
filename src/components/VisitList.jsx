import React from 'react'
import Badge from './Badge.jsx'
import EmptyState from './EmptyState.jsx'
import { formatDate } from '../utils/dates.js'

// Visit History list — see blueprint §11. Each row opens a VisitDetailModal.
export default function VisitList({ visits, onOpen, emptyTitle = 'No visits recorded yet' }) {
  if (!visits.length) return <EmptyState title={emptyTitle} />

  return (
    <div className="bg-surface border border-borderc rounded-xl shadow-card divide-y divide-borderc overflow-hidden">
      {visits.map(v => (
        <button
          key={v.id}
          onClick={() => onOpen(v)}
          className="w-full text-left px-4 py-3.5 flex flex-wrap items-center justify-between gap-2 hover:bg-base/60 transition-colors"
        >
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink">
              Visit #{v.visitNumber} — {formatDate(v.date)}
              {v.isCurrent && <span className="ml-2 text-[11px] font-semibold text-saffron-dark bg-saffron-tint border border-saffron/30 rounded-full px-2 py-0.5">Current</span>}
            </p>
            <p className="text-xs text-muted mt-0.5">{v.type} · {v.department}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {v.treatmentResponse && <Badge status={v.treatmentResponse} />}
            <Badge status={v.status} />
          </div>
        </button>
      ))}
    </div>
  )
}
