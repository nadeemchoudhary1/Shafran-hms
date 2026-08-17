import React, { useState } from 'react'
import { useActions } from '../demo/store/actions.js'
import { useAuth } from '../demo/store/AuthContext.jsx'
import { useToast } from './Toast.jsx'
import Badge from './Badge.jsx'
import EmptyState from './EmptyState.jsx'
import { Button, Input } from './FormField.jsx'
import { formatDate, timeAgo } from '../utils/dates.js'

const NEXT_STATUS = { Pending: 'In Progress', 'In Progress': 'Completed' }

export default function MyTasks() {
  const { currentUser } = useAuth()
  const { state, updateTaskStatus, addTaskComment } = useActions()
  const { push } = useToast()
  const [openId, setOpenId] = useState(null)
  const [comment, setComment] = useState('')

  const myTasks = state.tasks
    .filter(t => t.assignedTo === currentUser.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  const counts = {
    Pending: myTasks.filter(t => t.status === 'Pending').length,
    'In Progress': myTasks.filter(t => t.status === 'In Progress').length,
    Completed: myTasks.filter(t => t.status === 'Completed').length,
  }

  if (!myTasks.length) {
    return <EmptyState title="No tasks assigned" description="Tasks assigned to you by Admin will appear here." />
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-3">
        {Object.entries(counts).map(([k, v]) => (
          <div key={k} className="bg-surface border border-borderc rounded-xl p-3.5 text-center shadow-card">
            <p className="font-display text-xl font-semibold text-ink">{v}</p>
            <p className="text-xs text-muted">{k}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {myTasks.map(t => {
          const isOpen = openId === t.id
          const overdue = t.status !== 'Completed' && new Date(t.dueDate) < new Date(new Date().toDateString())
          return (
            <div key={t.id} className="bg-surface border border-borderc rounded-xl p-4 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-ink text-sm">{t.title}</p>
                  <p className="text-xs text-muted mt-1">{t.description}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-muted">
                    <span>Due {formatDate(t.dueDate)}</span>
                    <span>·</span>
                    <span>{t.priority} priority</span>
                    {t.department && <><span>·</span><span>{t.department}</span></>}
                  </div>
                </div>
                <Badge status={overdue ? 'Overdue' : t.status} />
              </div>

              <div className="flex flex-wrap gap-2 mt-3">
                {NEXT_STATUS[t.status] && (
                  <Button variant="secondary" onClick={() => { updateTaskStatus(t.id, NEXT_STATUS[t.status]); push(`Task moved to "${NEXT_STATUS[t.status]}".`, 'success') }}>
                    {t.status === 'Pending' ? 'Start Task' : 'Mark Completed'}
                  </Button>
                )}
                <Button variant="ghost" onClick={() => setOpenId(isOpen ? null : t.id)}>
                  {isOpen ? 'Hide comments' : `Comments (${t.comments?.length || 0})`}
                </Button>
              </div>

              {isOpen && (
                <div className="mt-3 pt-3 border-t border-borderc flex flex-col gap-2">
                  {(t.comments || []).map((c, i) => (
                    <div key={i} className="text-sm bg-base/60 rounded-md px-3 py-2">
                      <p>{c.text}</p>
                      <p className="text-xs text-muted mt-0.5">{timeAgo(c.at)}</p>
                    </div>
                  ))}
                  <form
                    className="flex gap-2 mt-1"
                    onSubmit={e => { e.preventDefault(); if (!comment.trim()) return; addTaskComment(t.id, comment.trim()); setComment('') }}
                  >
                    <Input value={comment} onChange={e => setComment(e.target.value)} placeholder="Add a comment…" />
                    <Button type="submit" variant="secondary">Add</Button>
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
