import React from 'react'
import { Link } from 'react-router-dom'
import { timeAgo } from '../utils/dates.js'

export default function NotificationsPanel({ notifications, onClose, onMarkRead, onMarkAllRead }) {
  return (
    <div className="absolute right-0 top-full mt-2 w-[min(380px,92vw)] bg-surface border border-borderc rounded-xl shadow-card z-50 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-borderc">
        <p className="font-display font-semibold text-sm">Notifications</p>
        {notifications.some(n => !n.read) && (
          <button onClick={onMarkAllRead} className="text-xs text-brand-dark font-medium hover:underline">Mark all read</button>
        )}
      </div>
      <div className="max-h-96 overflow-y-auto">
        {notifications.length === 0 && (
          <p className="text-sm text-muted text-center py-8 px-4">You're all caught up.</p>
        )}
        {notifications.map(n => (
          <Link
            key={n.id}
            to={n.link || '#'}
            onClick={() => { onMarkRead(n.id); onClose() }}
            className={"flex items-start gap-2.5 px-4 py-3 border-b border-borderc last:border-0 hover:bg-base/60 " + (!n.read ? 'bg-brand-tint/40' : '')}
          >
            {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-saffron mt-1.5 shrink-0" aria-hidden />}
            <div className={!n.read ? '' : 'pl-3.5'}>
              <p className="text-sm text-ink leading-snug">{n.message}</p>
              <p className="text-xs text-muted mt-0.5 font-mono">{timeAgo(n.createdAt)}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
