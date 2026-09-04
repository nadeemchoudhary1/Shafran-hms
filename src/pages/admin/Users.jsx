import React, { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import Modal from '../../components/Modal.jsx'
import { Button, Field, Input, Select } from '../../components/FormField.jsx'
import { useToast } from '../../components/Toast.jsx'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import * as userService from '../../api/userService.js'
import { getErrorMessage } from '../../api/errors.js'
import { omitEmpty } from '../../utils/object.js'
import { ROLE_LABELS } from '../../utils/permissions.js'

const STAFF_ROLES = Object.keys(ROLE_LABELS).filter(r => r !== 'patient')

function generateTempPassword() {
  // UX convenience only — the backend never trusts this value as
  // authoritative; it's just a starting suggestion the admin can edit,
  // and the backend independently generates its own secure temp
  // password for the reset-credentials flow regardless (§16).
  return `Shafran-${Math.random().toString(36).slice(2, 8)}-${Math.floor(Math.random() * 100)}!`
}

export default function AdminUsers() {
  const { currentUser, hasPermission } = useAuth()
  const { push } = useToast()
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    const timer = setTimeout(async () => {
      try {
        const result = await userService.listUsers({ q: q.trim() || undefined, role: role || undefined, status: status || undefined, limit: 100 })
        if (cancelled) return
        setItems(result.items)
        setTotal(result.total)
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, q ? 300 : 0)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [q, role, status, refreshKey])

  function patchUser(updated) {
    setItems(list => list.map(u => (u._id === updated._id ? updated : u)))
  }

  async function toggleStatus(user) {
    try {
      const updated = await userService.updateUserStatus(user._id, !user.isActive)
      patchUser(updated)
      push(`${user.name} ${updated.isActive ? 'enabled' : 'disabled'}.`, 'success')
    } catch (err) {
      push(getErrorMessage(err), 'error')
    }
  }

  async function changeRole(user, newRole) {
    if (newRole === user.role) return
    try {
      const updated = await userService.updateUserRole(user._id, newRole)
      patchUser(updated)
      push(`${user.name}'s role changed to ${ROLE_LABELS[newRole] || newRole}.`, 'success')
    } catch (err) {
      push(getErrorMessage(err), 'error')
    }
  }

  async function resetCredentials(user) {
    try {
      const { tempPassword } = await userService.resetUserCredentials(user._id)
      push(`Temporary password for ${user.name}: ${tempPassword} (shown once — share securely).`, 'brand')
    } catch (err) {
      push(getErrorMessage(err), 'error')
    }
  }

  const canManage = hasPermission('users.edit')

  return (
    <Layout title="Users">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <SearchInput value={q} onChange={setQ} placeholder="Search by name or email…" />
            <Select value={role} onChange={e => setRole(e.target.value)} className="!w-44">
              <option value="">All roles</option>
              {STAFF_ROLES.map(r => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </Select>
            <Select value={status} onChange={e => setStatus(e.target.value)} className="!w-36">
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Disabled</option>
            </Select>
          </div>
          {hasPermission('users.create') && <Button onClick={() => setCreateOpen(true)}>+ Create User</Button>}
        </div>

        {error ? (
          <div className="bg-danger-tint border border-danger/25 rounded-xl p-5 text-sm text-danger flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" onClick={() => setRefreshKey(k => k + 1)}>Retry</Button>
          </div>
        ) : loading ? (
          <div className="bg-surface border border-borderc rounded-xl p-10 text-center text-sm text-muted">Loading users…</div>
        ) : (
          <>
            <DataTable
              emptyTitle="No users found"
              keyField="_id"
              columns={[
                { key: 'name', label: 'Name' },
                { key: 'email', label: 'Email / Phone', render: r => <span className="font-mono text-xs">{r.email || r.phone || '—'}</span> },
                {
                  key: 'role', label: 'Role', render: r => (
                    canManage && r._id !== currentUser.id ? (
                      <Select value={r.role} onChange={e => changeRole(r, e.target.value)} className="!w-40 !py-1">
                        {STAFF_ROLES.map(role => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                      </Select>
                    ) : <span>{ROLE_LABELS[r.role] || r.role}</span>
                  ),
                },
                { key: 'department', label: 'Department', render: r => r.department || '—' },
                { key: 'status', label: 'Status', render: r => <Badge status={r.isActive ? 'Active' : 'Inactive'} /> },
                {
                  key: 'actions', label: 'Actions', render: r => (
                    <div className="flex flex-wrap gap-1.5">
                      {canManage && r._id !== currentUser.id && (
                        <button
                          onClick={() => toggleStatus(r)}
                          className={"text-xs font-medium px-2.5 py-1.5 rounded-md border transition-colors " +
                            (r.isActive ? 'border-danger/30 text-danger hover:bg-danger-tint' : 'border-brand/30 text-brand-dark hover:bg-brand-tint')}
                        >
                          {r.isActive ? 'Disable' : 'Enable'}
                        </button>
                      )}
                      {canManage && (
                        <button
                          onClick={() => resetCredentials(r)}
                          className="text-xs font-medium px-2.5 py-1.5 rounded-md border border-borderc text-muted hover:bg-base"
                        >
                          Reset Password
                        </button>
                      )}
                    </div>
                  ),
                },
              ]}
              rows={items}
            />
            <p className="text-sm text-muted">{total} user{total === 1 ? '' : 's'} total</p>
          </>
        )}
      </div>

      <CreateUserModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => { setCreateOpen(false); setRefreshKey(k => k + 1) }}
      />
    </Layout>
  )
}

function CreateUserModal({ open, onClose, onCreated }) {
  const { push } = useToast()
  const [form, setForm] = useState(initial())
  const [submitting, setSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})

  function initial() {
    return { name: '', email: '', phone: '', role: 'receptionist', department: '', designation: '', tempPassword: generateTempPassword() }
  }

  useEffect(() => { if (open) { setForm(initial()); setFieldErrors({}) } }, [open])

  function set(k, v) { setForm(f => ({ ...f, [k]: v })); setFieldErrors(fe => ({ ...fe, [k]: undefined })) }

  async function handleSubmit(e) {
    e.preventDefault()
    setSubmitting(true)
    try {
      await userService.createUser(omitEmpty(form))
      push('User created.', 'success')
      onCreated?.()
    } catch (err) {
      if (err.isValidation) setFieldErrors(err.fieldErrorMap())
      push(getErrorMessage(err), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Create User">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label="Full Name" required hint={fieldErrors.name}><Input required value={form.name} onChange={e => set('name', e.target.value)} /></Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Email" hint={fieldErrors.email}><Input type="email" value={form.email} onChange={e => set('email', e.target.value)} /></Field>
          <Field label="Phone" hint={fieldErrors.phone}><Input value={form.phone} onChange={e => set('phone', e.target.value)} /></Field>
        </div>
        <Field label="Role" required>
          <Select value={form.role} onChange={e => set('role', e.target.value)}>
            {STAFF_ROLES.map(r => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </Select>
        </Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Department"><Input value={form.department} onChange={e => set('department', e.target.value)} /></Field>
          <Field label="Designation"><Input value={form.designation} onChange={e => set('designation', e.target.value)} /></Field>
        </div>
        <Field label="Temporary Password" required hint={fieldErrors.tempPassword || 'The user must change this on first login.'}>
          <Input required value={form.tempPassword} onChange={e => set('tempPassword', e.target.value)} minLength={10} />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={submitting}>{submitting ? 'Creating…' : 'Create User'}</Button>
        </div>
      </form>
    </Modal>
  )
}
