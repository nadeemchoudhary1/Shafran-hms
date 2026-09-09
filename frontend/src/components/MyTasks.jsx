import React, { useCallback, useEffect, useState } from 'react'
import * as taskService from '../api/taskService.js'
import { getErrorMessage } from '../api/errors.js'
import { useToast } from './Toast.jsx'
import Badge from './Badge.jsx'
import EmptyState from './EmptyState.jsx'
import RefreshButton from './RefreshButton.jsx'
import { Button, Input } from './FormField.jsx'
import { formatDate, timeAgo } from '../utils/dates.js'
import { useTranslation } from '../i18n/I18nContext.jsx'
import { translatePriority, translateDepartment } from '../utils/enumLabels.js'

const NEXT_ACTION = { PENDING: { labelKey: 'tasks.startTask', run: taskService.startTask }, IN_PROGRESS: { labelKey: 'tasks.markCompleted', run: taskService.completeTask } }
const COUNT_STATUS_KEY = { PENDING: 'status.pending', IN_PROGRESS: 'status.inProgress', COMPLETED: 'status.completed' }

// Step 14I — real backend data only. GET /tasks/my-tasks is already
// scoped to `assignedTo: actor.id` server-side (row-level, per
// taskService.js) — never a client-side filter over every hospital
// task. `isOverdue` is the backend's own live-computed flag on each
// task, never a raw date comparison performed here.
export default function MyTasks() {
  const { t } = useTranslation()
  const { push } = useToast()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [tasks, setTasks] = useState([])
  const [openId, setOpenId] = useState(null)
  const [comment, setComment] = useState('')
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { items } = await taskService.listMyTasks({ limit: 100 })
      setTasks(items)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) return <p className="text-sm text-muted">{t('common.loading')}</p>
  if (error) {
    return (
      <div className="bg-danger-tint border border-danger/25 rounded-xl p-5 text-sm text-danger flex items-center justify-between gap-3">
        <span>{error}</span>
        <Button variant="secondary" onClick={load}>{t('common.retry')}</Button>
      </div>
    )
  }
  if (!tasks.length) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex justify-end"><RefreshButton onRefresh={load} /></div>
        <EmptyState title={t('tasks.noTasksAssigned')} description={t('tasks.noTasksAssignedDescription')} />
      </div>
    )
  }

  const counts = {
    PENDING: tasks.filter(t => t.status === 'PENDING').length,
    IN_PROGRESS: tasks.filter(t => t.status === 'IN_PROGRESS').length,
    COMPLETED: tasks.filter(t => t.status === 'COMPLETED').length,
  }

  async function advance(task) {
    const action = NEXT_ACTION[task.status]
    if (!action) return
    setBusyId(task._id)
    try {
      await action.run(task._id)
      push(t('tasks.movedTo', { status: task.status === 'PENDING' ? t('status.inProgress') : t('status.completed') }), 'success')
      await load()
    } catch (err) {
      push(getErrorMessage(err), 'error')
    } finally {
      setBusyId(null)
    }
  }

  async function submitComment(task) {
    if (!comment.trim()) return
    setBusyId(task._id)
    try {
      await taskService.addComment(task._id, comment.trim())
      setComment('')
      await load()
    } catch (err) {
      push(getErrorMessage(err), 'error')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end"><RefreshButton onRefresh={load} /></div>
      <div className="grid grid-cols-3 gap-3">
        {Object.entries(counts).map(([k, v]) => (
          <div key={k} className="bg-surface border border-borderc rounded-xl p-3.5 text-center shadow-card">
            <p className="font-display text-xl font-semibold text-ink">{v}</p>
            <p className="text-xs text-muted">{t(COUNT_STATUS_KEY[k])}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {[...tasks].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(task => {
          const isOpen = openId === task._id
          const busy = busyId === task._id
          const action = NEXT_ACTION[task.status]
          return (
            <div key={task._id} className="bg-surface border border-borderc rounded-xl p-4 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-ink text-sm">{task.title}</p>
                  {task.description && <p className="text-xs text-muted mt-1">{task.description}</p>}
                  <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-muted">
                    {task.dueAt && <span>{t('common.dueDate')} {formatDate(task.dueAt)}</span>}
                    {task.dueAt && <span>·</span>}
                    <span>{translatePriority(t, task.priority)}</span>
                    {task.department && <><span>·</span><span>{translateDepartment(t, task.department)}</span></>}
                  </div>
                </div>
                <Badge status={task.isOverdue ? 'OVERDUE' : task.status} />
              </div>

              <div className="flex flex-wrap gap-2 mt-3">
                {action && (
                  <Button variant="secondary" disabled={busy} onClick={() => advance(task)}>
                    {t(action.labelKey)}
                  </Button>
                )}
                <Button variant="ghost" onClick={() => setOpenId(isOpen ? null : task._id)}>
                  {isOpen ? t('tasks.hideComments') : t('tasks.commentsCount', { count: task.comments?.length || 0 })}
                </Button>
              </div>

              {isOpen && (
                <div className="mt-3 pt-3 border-t border-borderc flex flex-col gap-2">
                  {(task.comments || []).map((c, i) => (
                    <div key={i} className="text-sm bg-base/60 rounded-md px-3 py-2">
                      <p>{c.comment}</p>
                      <p className="text-xs text-muted mt-0.5">{timeAgo(c.createdAt)}</p>
                    </div>
                  ))}
                  <form
                    className="flex gap-2 mt-1"
                    onSubmit={e => { e.preventDefault(); submitComment(task) }}
                  >
                    <Input value={comment} onChange={e => setComment(e.target.value)} placeholder={t('tasks.addCommentPlaceholder')} disabled={busy} />
                    <Button type="submit" variant="secondary" disabled={busy || !comment.trim()}>{t('common.add')}</Button>
                  </form>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
