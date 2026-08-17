import React, { useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import Modal from '../../components/Modal.jsx'
import { Field, Input, Select, Textarea, Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useToast } from '../../components/Toast.jsx'
import { users } from '../../demo/data/users.js'
import { formatDate, todayISO } from '../../utils/dates.js'

const ASSIGNABLE = users.filter(u => u.role !== 'admin' && u.role !== 'patient')

export default function AdminTasks() {
  const { state, createTask, updateTaskStatus } = useActions()
  const { push } = useToast()
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({ title: '', description: '', assignedTo: ASSIGNABLE[0].id, department: '', priority: 'Medium', dueDate: todayISO() })

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  function handleSubmit(e) {
    e.preventDefault()
    if (!form.title) return
    createTask(form)
    push('Task created and assigned.', 'success')
    setCreateOpen(false)
    setForm({ title: '', description: '', assignedTo: ASSIGNABLE[0].id, department: '', priority: 'Medium', dueDate: todayISO() })
  }

  function assigneeName(id) { return users.find(u => u.id === id)?.name || id }

  const rows = [...state.tasks].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  return (
    <Layout title="Staff Tasks">
      <div className="flex flex-col gap-4">
        <div className="flex justify-end">
          <Button onClick={() => setCreateOpen(true)}>+ Create Task</Button>
        </div>
        <DataTable
          emptyTitle="No tasks yet"
          columns={[
            { key: 'title', label: 'Task' },
            { key: 'assignee', label: 'Assignee', render: r => assigneeName(r.assignedTo) },
            { key: 'department', label: 'Department', render: r => r.department || '—' },
            { key: 'priority', label: 'Priority' },
            { key: 'createdBy', label: 'Created By', render: r => users.find(u => u.id === r.createdBy)?.name || 'System' },
            { key: 'dueDate', label: 'Due Date', render: r => formatDate(r.dueDate) },
            { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
            {
              key: 'actions', label: 'Actions', render: r => r.status !== 'Completed' && (
                <button
                  onClick={e => { e.stopPropagation(); updateTaskStatus(r.id, 'Cancelled'); push('Task cancelled.', 'brand') }}
                  className="text-xs text-danger hover:underline"
                >Cancel</button>
              ),
            },
          ]}
          rows={rows}
        />
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Task">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Field label="Task" required><Input required value={form.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Prepare conference room" /></Field>
          <Field label="Description"><Textarea rows={3} value={form.description} onChange={e => set('description', e.target.value)} /></Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Assign To" required>
              <Select value={form.assignedTo} onChange={e => set('assignedTo', e.target.value)}>
                {ASSIGNABLE.map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
              </Select>
            </Field>
            <Field label="Priority">
              <Select value={form.priority} onChange={e => set('priority', e.target.value)}>
                <option>Low</option><option>Medium</option><option>High</option>
              </Select>
            </Field>
            <Field label="Department"><Input value={form.department} onChange={e => set('department', e.target.value)} placeholder="e.g. Housekeeping" /></Field>
            <Field label="Due Date"><Input type="date" value={form.dueDate} onChange={e => set('dueDate', e.target.value)} /></Field>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create Task</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  )
}
