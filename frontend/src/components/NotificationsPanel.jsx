import React from 'react'
import { timeAgo } from '../utils/dates.js'
import { useTranslation } from '../i18n/I18nContext.jsx'

// Step 14I — real backend data only. `notifications` are real Notification
// documents (id/title/message/createdAt/isRead/taskId) — there is no
// `link` field on the backend model, so a notification tied to a task
// (`taskId` present) routes to the current role's own "My Tasks" page
// (the existing, un-redesigned per-role route every role already has)
// rather than a fabricated deep link.
export default function NotificationsPanel({ notifications, loading, error, onClose, onOpen, onMarkAllRead, onRetry }) {
  const { t } = useTranslation()
  return (
    <div className="absolute right-0 top-full mt-2 w-[min(380px,92vw)] bg-surface border border-borderc rounded-xl shadow-card z-50 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-borderc">
        <p className="font-display font-semibold text-sm">Notifications</p>
        {notifications.some(n => !n.isRead) && (
          <button onClick={onMarkAllRead} className="text-xs text-brand-dark font-medium hover:underline">Mark all read</button>
        )}
      </div>
      <div className="max-h-96 overflow-y-auto">
        {loading && <p className="text-sm text-muted text-center py-8 px-4">{t('common.loading')}</p>}
        {error && (
          <div className="text-center py-6 px-4">
            <p className="text-sm text-danger mb-2">{error}</p>
            <button onClick={onRetry} className="text-xs text-brand-dark font-medium hover:underline">{t('common.retry')}</button>
          </div>
        )}
        {!loading && !error && notifications.length === 0 && (
          <p className="text-sm text-muted text-center py-8 px-4">You're all caught up.</p>
        )}
        {!loading && !error && notifications.map(n => (
          <button
            key={n._id}
            onClick={() => onOpen(n)}
            className={"w-full text-left flex items-start gap-2.5 px-4 py-3 border-b border-borderc last:border-0 hover:bg-base/60 " + (!n.isRead ? 'bg-brand-tint/40' : '')}
          >
            {!n.isRead && <span className="w-1.5 h-1.5 rounded-full bg-saffron mt-1.5 shrink-0" aria-hidden />}
            <div className={!n.isRead ? '' : 'pl-3.5'}>
              <p className="text-sm text-ink leading-snug">{n.message}</p>
              <p className="text-xs text-muted mt-0.5 font-mono">{timeAgo(n.createdAt)}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
