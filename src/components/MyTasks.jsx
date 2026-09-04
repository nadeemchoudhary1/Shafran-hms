import React, { useCallback, useEffect, useState } from 'react'
import * as taskService from '../api/taskService.js'
import { getErrorMessage } from '../api/errors.js'
import { useToast } from './Toast.jsx'
import Badge from './Badge.jsx'
import EmptyState from './EmptyState.jsx'
import { Button, Input } from './FormField.jsx'
import { formatDate, timeAgo } from '../utils/dates.js'

const NEXT_ACTION = { PENDING: { label: 'Start Task', run: taskService.startTask }, IN_PROGRESS: { label: 'Mark Completed', run: taskService.completeTask } }

// Step 14I — real backend data only. GET /tasks/my-tasks is already
// scoped to `assignedTo: actor.id` server-side (row-level, per
// taskService.js) — never a client-side filter over every hospital
// task. `isOverdue` is the backend's own live-computed flag on each
// task, never a raw date comparison performed here.
export default function MyTasks() {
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

  if (loading) return <p className="text-sm text-muted">Loading…</p>
  if (error) {
    return (
      <div className="bg-danger-tint border border-danger/25 rounded-xl p-5 text-sm text-danger flex items-center justify-between gap-3">
        <span>{error}</span>
        <Button variant="secondary" onClick={load}>Retry</Button>
      </div>
    )
  }
  if (!tasks.length) {
    return <EmptyState title="No tasks assigned" description="Tasks assigned to you by Admin will appear here." />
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
      push(`Task moved to "${task.status === 'PENDING' ? 'In Progress' : 'Completed'}".`, 'success')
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
      <div className="grid grid-cols-3 gap-3">
        {Object.entries(counts).map(([k, v]) => (
          <div key={k} className="bg-surface border border-borderc rounded-xl p-3.5 text-center shadow-card">
            <p className="font-display text-xl font-semibold text-ink">{v}</p>
            <p className="text-xs text-muted">{k.replace('_', ' ')}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {[...tasks].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(t => {
          const isOpen = openId === t._id
          const busy = busyId === t._id
          const action = NEXT_ACTION[t.status]
          return (
            <div key={t._id} className="bg-surface border border-borderc rounded-xl p-4 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-ink text-sm">{t.title}</p>
                  {t.description && <p className="text-xs text-muted mt-1">{t.description}</p>}
                  <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-muted">
                    {t.dueAt && <span>Due {formatDate(t.dueAt)}</span>}
                    {t.dueAt && <span>·</span>}
                    <span>{t.priority} priority</span>
                    {t.department && <><span>·</span><span>{t.department}</span></>}
                  </div>
                </div>
                <Badge status={t.isOverdue ? 'OVERDUE' : t.status} />
              </div>

              <div className="flex flex-wrap gap-2 mt-3">
                {action && (
                  <Button variant="secondary" disabled={busy} onClick={() => advance(t)}>
                    {action.label}
                  </Button>
                )}
                <Button variant="ghost" onClick={() => setOpenId(isOpen ? null : t._id)}>
                  {isOpen ? 'Hide comments' : `Comments (${t.comments?.length || 0})`}
                </Button>
              </div>

              {isOpen && (
                <div className="mt-3 pt-3 border-t border-borderc flex flex-col gap-2">
                  {(t.comments || []).map((c, i) => (
                    <div key={i} className="text-sm bg-base/60 rounded-md px-3 py-2">
                      <p>{c.comment}</p>
                      <p className="text-xs text-muted mt-0.5">{timeAgo(c.createdAt)}</p>
                    </div>
                  ))}
                  <form
                    className="flex gap-2 mt-1"
                    onSubmit={e => { e.preventDefault(); submitComment(t) }}
                  >
                    <Input value={comment} onChange={e => setComment(e.target.value)} placeholder="Add a comment…" disabled={busy} />
                    <Button type="submit" variant="secondary" disabled={busy || !comment.trim()}>Add</Button>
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
