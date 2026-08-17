import React from 'react'

export default function EmptyState({ title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 border border-dashed border-borderc rounded-xl bg-surface/60">
      <div className="w-11 h-11 rounded-full bg-brand-tint flex items-center justify-center text-brand text-lg mb-3" aria-hidden>—</div>
      <p className="font-display text-base font-semibold text-ink mb-1">{title}</p>
      {description && <p className="text-sm text-muted max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
