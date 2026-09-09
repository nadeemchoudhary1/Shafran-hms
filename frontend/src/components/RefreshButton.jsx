import React, { useState } from 'react'
import { useToast } from './Toast.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'

// Reusable manual data-refresh control (Part 3/5 of the session-UX work).
// Deliberately NOT window.location.reload() and NOT anything that touches
// AuthContext/api/client.js's access token — this only ever calls the
// page-supplied `onRefresh`, which itself should only call the specific
// data services that page actually needs (never a blanket "refetch
// everything"). A caught failure here shows a toast and leaves whatever
// data was already on screen untouched — a broken widget must not blank
// the page.
export default function RefreshButton({ onRefresh, label, className = '' }) {
  const [refreshing, setRefreshing] = useState(false)
  const { push } = useToast()
  const { t } = useTranslation()
  const resolvedLabel = label ?? t('common.refreshData')

  async function handleClick() {
    if (refreshing) return // prevents duplicate simultaneous refreshes
    setRefreshing(true)
    try {
      await onRefresh()
    } catch (err) {
      push(t('common.refreshFailed'), 'error')
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={refreshing}
      title={resolvedLabel}
      aria-label={resolvedLabel}
      aria-busy={refreshing}
      className={
        "inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-base disabled:opacity-60 disabled:cursor-not-allowed transition-colors shrink-0 " +
        className
      }
    >
      <span className={"text-sm leading-none " + (refreshing ? 'animate-spin' : '')} aria-hidden>↻</span>
      <span className="hidden sm:inline">{refreshing ? t('common.refreshing') : t('common.refresh')}</span>
    </button>
  )
}
