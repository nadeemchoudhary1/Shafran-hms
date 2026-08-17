import React, { createContext, useCallback, useContext, useState } from 'react'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const push = useCallback((message, tone = 'success') => {
    const id = Math.random().toString(36).slice(2)
    setToasts(t => [...t, { id, message, tone }])
    setTimeout(() => {
      setToasts(t => t.filter(x => x.id !== id))
    }, 3800)
  }, [])

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-[min(360px,90vw)]">
        {toasts.map(t => (
          <div
            key={t.id}
            role="status"
            className={
              "rounded-lg border shadow-card px-4 py-3 text-sm font-medium bg-surface animate-[fadein_.15s_ease-out] " +
              (t.tone === 'success' ? 'border-success/30 text-success' :
               t.tone === 'error' ? 'border-danger/30 text-danger' :
               'border-brand/30 text-brand-dark')
            }
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
