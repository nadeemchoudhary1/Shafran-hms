import React from 'react'

export default function SearchInput({ value, onChange, placeholder = 'Search…' }) {
  return (
    <div className="relative w-full sm:w-72">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted text-sm" aria-hidden>⌕</span>
      <input
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border border-borderc bg-surface focus:border-brand outline-none placeholder:text-muted"
      />
    </div>
  )
}
