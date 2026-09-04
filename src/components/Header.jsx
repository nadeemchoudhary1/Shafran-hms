import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../demo/store/AuthContext.jsx'
import { useActions } from '../demo/store/actions.js'
import { useToast } from './Toast.jsx'
import NotificationsPanel from './NotificationsPanel.jsx'
import LanguageSwitcher from './LanguageSwitcher.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'
import * as notificationService from '../api/notificationService.js'
import { getErrorMessage } from '../api/errors.js'

// Step 14I — the notification bell/unread count/panel are now real
// backend data (GET /notifications, /notifications/unread-count, PATCH
// .../read, PATCH .../read-all — all scoped to the caller's own
// recipientId server-side, no admin bypass). Current-user display,
// logout, role-based nav and the Demo Forward button below are
// unchanged and untouched — Demo Forward still drives the unrelated
// mock demo-store simulation for every other still-mock module.
const UNREAD_POLL_MS = 60000

// Most roles' "My Tasks" page lives at /<role>/tasks, but a few role
// keys don't match their route segment 1:1 (receptionist -> /reception,
// pharmacist -> /pharmacy) and worker's My Tasks is its dashboard route
// itself, with no separate /worker/tasks page.
const TASKS_PATH_BY_ROLE = {
  admin: '/admin/tasks',
  receptionist: '/reception/tasks',
  doctor: '/doctor/tasks',
  lab: '/lab/tasks',
  pharmacist: '/pharmacy/tasks',
  radiology: '/radiology/tasks',
  nursing: '/nursing/tasks',
  billing: '/billing/tasks',
  worker: '/worker',
}

export default function Header({ onMenuClick, title }) {
  const { currentUser, logout } = useAuth()
  const { demoForward } = useActions()
  const { push } = useToast()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [notifOpen, setNotifOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)

  const [unread, setUnread] = useState(0)
  const [notifications, setNotifications] = useState([])
  const [notifLoading, setNotifLoading] = useState(false)
  const [notifError, setNotifError] = useState(null)

  const refreshUnread = useCallback(async () => {
    try {
      setUnread(await notificationService.getUnreadCount())
    } catch {
      // Silent — the bell simply keeps its last known count on a
      // transient failure; the panel itself surfaces a real error when opened.
    }
  }, [])

  useEffect(() => {
    refreshUnread()
    const interval = setInterval(refreshUnread, UNREAD_POLL_MS)
    return () => clearInterval(interval)
  }, [refreshUnread])

  const loadNotifications = useCallback(async () => {
    setNotifLoading(true)
    setNotifError(null)
    try {
      const { items } = await notificationService.listMyNotifications({ limit: 20 })
      setNotifications(items)
    } catch (err) {
      setNotifError(getErrorMessage(err))
    } finally {
      setNotifLoading(false)
    }
  }, [])

  function toggleNotifications() {
    const next = !notifOpen
    setNotifOpen(next)
    setUserOpen(false)
    if (next) loadNotifications()
  }

  async function handleOpenNotification(n) {
    setNotifOpen(false)
    if (!n.isRead) {
      try {
        await notificationService.markAsRead(n._id)
        setUnread(u => Math.max(0, u - 1))
      } catch (err) {
        push(getErrorMessage(err), 'error')
      }
    }
    const tasksPath = TASKS_PATH_BY_ROLE[currentUser.role]
    if (n.taskId && tasksPath) navigate(tasksPath)
  }

  async function handleMarkAllRead() {
    try {
      await notificationService.markAllAsRead()
      setNotifications(ns => ns.map(n => ({ ...n, isRead: true })))
      setUnread(0)
    } catch (err) {
      push(getErrorMessage(err), 'error')
    }
  }

  function handleForward() {
    demoForward()
    push('Demo Forward: simulated the next external event.', 'brand')
  }

  return (
    <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur border-b border-borderc">
      <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <button onClick={onMenuClick} className="lg:hidden w-9 h-9 rounded-lg hover:bg-base flex items-center justify-center text-lg shrink-0" aria-label={t('common.menu')}>☰</button>
          <h1 className="font-display font-semibold text-base sm:text-lg text-ink truncate">{title}</h1>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <LanguageSwitcher />
          <button
            onClick={handleForward}
            title="Simulate the next external event for this role"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-saffron/40 bg-saffron-tint text-saffron-dark px-3 py-2 text-xs font-semibold hover:bg-saffron/20 transition-colors"
          >
            ⏩ DEMO FORWARD
          </button>
          <button
            onClick={handleForward}
            title="Demo Forward"
            className="sm:hidden w-9 h-9 rounded-lg border border-saffron/40 bg-saffron-tint text-saffron-dark flex items-center justify-center"
          >
            ⏩
          </button>

          <div className="relative">
            <button
              onClick={toggleNotifications}
              className="relative w-9 h-9 rounded-lg hover:bg-base flex items-center justify-center text-lg"
              aria-label={t('nav.notifications')}
            >
              🔔
              {unread > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-danger" aria-hidden />
              )}
            </button>
            {notifOpen && (
              <NotificationsPanel
                notifications={notifications}
                loading={notifLoading}
                error={notifError}
                onClose={() => setNotifOpen(false)}
                onOpen={handleOpenNotification}
                onMarkAllRead={handleMarkAllRead}
                onRetry={loadNotifications}
              />
            )}
          </div>

          <div className="relative">
            <button
              onClick={() => { setUserOpen(v => !v); setNotifOpen(false) }}
              className="flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-lg hover:bg-base"
            >
              <span className="w-7 h-7 rounded-full bg-brand text-white text-xs font-semibold flex items-center justify-center shrink-0">{currentUser.initials}</span>
              <span className="hidden md:block text-left">
                <span className="block text-sm font-medium leading-tight text-ink">{currentUser.name}</span>
                <span className="block text-[11px] text-muted leading-tight">{t(`roles.${currentUser.role}`)}</span>
              </span>
            </button>
            {userOpen && (
              <div className="absolute right-0 top-full mt-2 w-48 bg-surface border border-borderc rounded-xl shadow-card z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-borderc md:hidden">
                  <p className="text-sm font-medium text-ink">{currentUser.name}</p>
                  <p className="text-xs text-muted">{t(`roles.${currentUser.role}`)}</p>
                </div>
                <button
                  onClick={() => { logout(); navigate('/login') }}
                  className="w-full text-left px-4 py-2.5 text-sm text-danger hover:bg-danger-tint"
                >
                  {t('common.logout')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
