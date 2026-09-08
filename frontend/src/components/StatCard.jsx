import React from 'react'

// Tailwind only picks up class names it can find literally in source, so the
// tone → class mapping must be a static lookup rather than a template string.
const TONE_TEXT = {
  ink: 'text-ink',
  brand: 'text-brand',
  saffron: 'text-saffron-dark',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
  info: 'text-info',
}

export default function StatCard({ label, value, hint, tone = 'ink', icon }) {
  return (
    <div className="bg-surface border border-borderc rounded-xl p-4 shadow-card flex flex-col gap-1 min-w-0">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted uppercase tracking-wide truncate">{label}</span>
        {icon && <span className="text-lg leading-none" aria-hidden>{icon}</span>}
      </div>
      <span className={`font-display text-2xl font-semibold ${TONE_TEXT[tone] || TONE_TEXT.ink}`}>{value}</span>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </div>
  )
}
