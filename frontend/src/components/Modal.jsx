import React, { useEffect } from 'react'

export default function Modal({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return
    function onKey(e) { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div role="dialog" aria-modal="true" className="no-print fixed inset-0 z-50 flex items-start sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} aria-hidden />
      <div className={`relative bg-surface w-full ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'} sm:rounded-xl shadow-card max-h-[92vh] sm:max-h-[88vh] overflow-y-auto`}>
        <div className="sticky top-0 bg-surface border-b border-borderc px-5 py-4 flex items-center justify-between z-10">
          <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-full hover:bg-base flex items-center justify-center text-muted text-lg">×</button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}
