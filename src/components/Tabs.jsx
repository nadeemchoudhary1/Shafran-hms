import React from 'react'

export default function Tabs({ tabs, active, onChange }) {
  return (
    <div className="flex gap-1 border-b border-borderc overflow-x-auto no-scrollbar">
      {tabs.map(t => (
        <button
          key={t.key}
          onClick={() => onChange(t.key)}
          className={
            "px-3.5 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors " +
            (active === t.key
              ? 'border-brand text-brand-dark'
              : 'border-transparent text-muted hover:text-ink')
          }
        >
          {t.label}{typeof t.count === 'number' && <span className="ml-1.5 text-xs text-muted">({t.count})</span>}
        </button>
      ))}
    </div>
  )
}
