import React, { useCallback, useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import Modal from '../../components/Modal.jsx'
import { Field, Input, Select, Textarea, Button } from '../../components/FormField.jsx'
import * as taskService from '../../api/taskService.js'
import * as userService from '../../api/userService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useToast } from '../../components/Toast.jsx'
import { formatDate, todayISO } from '../../utils/dates.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT']

// Step 14I — real backend data only (one bounded page, limit 100).
// `GET /tasks` is unscoped for the admin role (the only role holding
// tasks.assign — confirmed in permissionCatalog.js), so this is the
// hospital-wide task list, never a client-side merge of per-worker
// fetches. Reassignment reuses the exact same PATCH /:id/assign
// endpoint as first-time assignment — the backend itself distinguishes
// ASSIGN vs REASSIGN and notifies accordingly.
export default function AdminTasks() {
  const { t } = useTranslation()
  const { push } = useToast()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [tasks, setTasks] = useState([])
  const [assignees, setAssignees] = useState(null)
  const [userById, setUserById] = useState({})

  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({ title: '', description: '', assignedTo: '', department: '', priority: 'MEDIUM', dueDate: todayISO() })
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [reassigningId, setReassigningId] = useState(null)
  const [reassignTo, setReassignTo] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [taskResult, userResult] = await Promise.all([
        taskService.listTasks({ limit: 100 }),
        userService.listUsers({ limit: 100 }),
      ])
      setTasks(taskResult.items)
      const assignable = userResult.items.filter(u => u.role !== 'admin' && u.role !== 'patient')
      setAssignees(assignable)
      setUserById(Object.fromEntries(userResult.items.map(u => [u._id, u])))
      setForm(f => ({ ...f, assignedTo: f.assignedTo || assignable[0]?._id || '' }))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  async function handleCreate(e) {
    e.preventDefault()
    if (!form.title.trim()) return
    setSaving(true)
    try {
      await taskService.createTask({
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        assignedTo: form.assignedTo || undefined,
        department: form.department.trim() || undefined,
        priority: form.priority,
        dueAt: form.dueDate || undefined,
      })
      push('Task created and assigned.', 'success')
      setCreateOpen(false)
      setForm({ title: '', description: '', assignedTo: assignees?.[0]?._id || '', department: '', priority: 'MEDIUM', dueDate: todayISO() })
      await load()
    } catch (err) {
      push(getErrorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleCancel(task) {
    const reason = window.prompt('Reason for cancellation:')
    if (!reason || !reason.trim()) return
    setBusyId(task._id)
    try {
      await taskService.cancelTask(task._id, reason.trim())
      push('Task cancelled.', 'brand')
      await load()
    } catch (err) {
      push(getErrorMessage(err), 'error')
    } finally {
      setBusyId(null)
    }
  }

  async function handleReassign(task) {
    if (!reassignTo) return
    setBusyId(task._id)
    try {
      await taskService.assignTask(task._id, reassignTo)
      push(task.assignedTo ? 'Task reassigned.' : 'Task assigned.', 'success')
      setReassigningId(null); setReassignTo('')
      await load()
    } catch (err) {
      push(getErrorMessage(err), 'error')
    } finally {
      setBusyId(null)
    }
  }

  async function handleDueCheck() {
    setBusyId('due-check')
    try {
      const result = await taskService.runDueCheck()
      push(`Checked ${result.scanned} open task(s) — ${result.dueSoonCount} due-soon, ${result.overdueCount} overdue notification(s) sent.`, 'success')
    } catch (err) {
      push(getErrorMessage(err), 'error')
    } finally {
      setBusyId(null)
    }
  }

  if (loading) return <Layout title={t('pageTitles.staffTasks')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('pageTitles.staffTasks')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('common.retry')}</Button>
      </Layout>
    )
  }

  const rows = [...tasks].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  return (
    <Layout title={t('pageTitles.staffTasks')}>
      <div className="flex flex-col gap-4">
        <div className="flex justify-end gap-2">
          <Button variant="secondary" disabled={busyId === 'due-check'} onClick={handleDueCheck}>Check Due/Overdue</Button>
          <Button onClick={() => setCreateOpen(true)}>+ Create Task</Button>
        </div>
        <DataTable
          keyField="_id"
          emptyTitle="No tasks yet"
          columns={[
            { key: 'title', label: 'Task' },
            {
              key: 'assignee', label: 'Assignee', render: r => (
                reassigningId === r._id ? (
                  <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                    <Select value={reassignTo} onChange={e => setReassignTo(e.target.value)} className="!w-40 !py-1">
                      <option value="">Select…</option>
                      {assignees?.map(u => <option key={u._id} value={u._id}>{u.name}</option>)}
                    </Select>
                    <Button variant="secondary" className="!px-2 !py-1 text-xs" disabled={!reassignTo || busyId === r._id} onClick={() => handleReassign(r)}>{t('common.save')}</Button>
                    <button className="text-xs text-muted hover:underline" onClick={() => setReassigningId(null)}>{t('common.cancel')}</button>
                  </div>
                ) : (
                  <button className="text-left hover:underline" onClick={e => { e.stopPropagation(); setReassigningId(r._id); setReassignTo(r.assignedTo || '') }}>
                    {userById[r.assignedTo]?.name || 'Unassigned'}
                  </button>
                )
              ),
            },
            { key: 'department', label: 'Department', render: r => r.department || '—' },
            { key: 'priority', label: 'Priority' },
            { key: 'createdBy', label: 'Created By', render: r => userById[r.assignedBy]?.name || '—' },
            { key: 'dueDate', label: 'Due Date', render: r => r.dueAt ? formatDate(r.dueAt) : '—' },
            { key: 'status', label: 'Status', render: r => <Badge status={r.isOverdue ? 'OVERDUE' : r.status} /> },
            {
              key: 'actions', label: 'Actions', render: r => !['COMPLETED', 'CANCELLED'].includes(r.status) && (
                <button
                  onClick={e => { e.stopPropagation(); handleCancel(r) }}
                  disabled={busyId === r._id}
                  className="text-xs text-danger hover:underline"
                >{t('common.cancel')}</button>
              ),
            },
          ]}
          rows={rows}
        />
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Task">
        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          <Field label="Task" required><Input required value={form.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Prepare conference room" /></Field>
          <Field label="Description"><Textarea rows={3} value={form.description} onChange={e => set('description', e.target.value)} /></Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Assign To">
              <Select value={form.assignedTo} onChange={e => set('assignedTo', e.target.value)}>
                <option value="">Unassigned</option>
                {assignees?.map(u => <option key={u._id} value={u._id}>{u.name} ({t(`roles.${u.role}`)})</option>)}
              </Select>
            </Field>
            <Field label="Priority">
              <Select value={form.priority} onChange={e => set('priority', e.target.value)}>
                {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
              </Select>
            </Field>
            <Field label="Department"><Input value={form.department} onChange={e => set('department', e.target.value)} placeholder="e.g. Housekeeping" /></Field>
            <Field label="Due Date"><Input type="date" value={form.dueDate} onChange={e => set('dueDate', e.target.value)} /></Field>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" disabled={saving} onClick={() => setCreateOpen(false)}>{t('common.cancel')}</Button>
            <Button type="submit" disabled={saving}>Create Task</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  )
}
