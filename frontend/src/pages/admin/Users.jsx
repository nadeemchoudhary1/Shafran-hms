import React, { useCallback, useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import Modal from '../../components/Modal.jsx'
import { Button, Field, Input, Select } from '../../components/FormField.jsx'
import RefreshButton from '../../components/RefreshButton.jsx'
import { useToast } from '../../components/Toast.jsx'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import * as userService from '../../api/userService.js'
import { getErrorMessage } from '../../api/errors.js'
import { omitEmpty } from '../../utils/object.js'
import { ROLE_LABELS } from '../../utils/permissions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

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
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)

  // The actual fetch, reused by both the debounced search/filter effect
  // below and the manual Refresh button (no debounce for a direct click).
  const fetchUsers = useCallback(async () => {
    const result = await userService.listUsers({ q: q.trim() || undefined, role: role || undefined, status: status || undefined, limit: 100 })
    setItems(result.items)
    setTotal(result.total)
  }, [q, role, status])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    const timer = setTimeout(async () => {
      try {
        await fetchUsers()
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, q ? 300 : 0)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [fetchUsers, refreshKey, q])

  function patchUser(updated) {
    setItems(list => list.map(u => (u._id === updated._id ? updated : u)))
  }

  async function toggleStatus(user) {
    try {
      const updated = await userService.updateUserStatus(user._id, !user.isActive)
      patchUser(updated)
      push(t(updated.isActive ? 'admin.users.userEnabled' : 'admin.users.userDisabled', { name: user.name }), 'success')
    } catch (err) {
      push(getErrorMessage(err), 'error')
    }
  }

  async function changeRole(user, newRole) {
    if (newRole === user.role) return
    try {
      const updated = await userService.updateUserRole(user._id, newRole)
      patchUser(updated)
      push(t('admin.users.roleChanged', { name: user.name, role: t(`roles.${newRole}`) }), 'success')
    } catch (err) {
      push(getErrorMessage(err), 'error')
    }
  }

  async function resetCredentials(user) {
    try {
      const { tempPassword } = await userService.resetUserCredentials(user._id)
      push(t('admin.users.tempPasswordShown', { name: user.name, password: tempPassword }), 'brand')
    } catch (err) {
      push(getErrorMessage(err), 'error')
    }
  }

  const canManage = hasPermission('users.edit')

  return (
    <Layout title={t('nav.users')}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <SearchInput value={q} onChange={setQ} placeholder={t('admin.users.searchPlaceholder')} />
            <Select value={role} onChange={e => setRole(e.target.value)} className="!w-44">
              <option value="">{t('admin.users.allRoles')}</option>
              {STAFF_ROLES.map(r => <option key={r} value={r}>{t(`roles.${r}`)}</option>)}
            </Select>
            <Select value={status} onChange={e => setStatus(e.target.value)} className="!w-36">
              <option value="">{t('admin.users.allStatuses')}</option>
              <option value="active">{t('admin.users.statusActive')}</option>
              <option value="inactive">{t('admin.users.statusDisabled')}</option>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <RefreshButton onRefresh={fetchUsers} />
            {hasPermission('users.create') && <Button onClick={() => setCreateOpen(true)}>{t('admin.users.createUser')}</Button>}
          </div>
        </div>

        {error ? (
          <div className="bg-danger-tint border border-danger/25 rounded-xl p-5 text-sm text-danger flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" onClick={() => setRefreshKey(k => k + 1)}>{t('common.retry')}</Button>
          </div>
        ) : loading ? (
          <div className="bg-surface border border-borderc rounded-xl p-10 text-center text-sm text-muted">{t('admin.users.loadingUsers')}</div>
        ) : (
          <>
            <DataTable
              emptyTitle={t('admin.users.noUsersFound')}
              keyField="_id"
              columns={[
                { key: 'name', label: t('common.name') },
                { key: 'email', label: `${t('common.email')} / ${t('common.phone')}`, render: r => <span className="font-mono text-xs">{r.email || r.phone || '—'}</span> },
                {
                  key: 'role', label: t('common.role'), render: r => (
                    canManage && r._id !== currentUser.id ? (
                      <Select value={r.role} onChange={e => changeRole(r, e.target.value)} className="!w-40 !py-1">
                        {STAFF_ROLES.map(role => <option key={role} value={role}>{t(`roles.${role}`)}</option>)}
                      </Select>
                    ) : <span>{t(`roles.${r.role}`)}</span>
                  ),
                },
                { key: 'department', label: t('common.department'), render: r => r.department || '—' },
                { key: 'status', label: t('common.status'), render: r => <Badge status={r.isActive ? 'Active' : 'Inactive'} /> },
                {
                  key: 'actions', label: t('common.actions'), render: r => (
                    <div className="flex flex-wrap gap-1.5">
                      {canManage && r._id !== currentUser.id && (
                        <button
                          onClick={() => toggleStatus(r)}
                          className={"text-xs font-medium px-2.5 py-1.5 rounded-md border transition-colors " +
                            (r.isActive ? 'border-danger/30 text-danger hover:bg-danger-tint' : 'border-brand/30 text-brand-dark hover:bg-brand-tint')}
                        >
                          {r.isActive ? t('admin.users.disable') : t('admin.users.enable')}
                        </button>
                      )}
                      {canManage && (
                        <button
                          onClick={() => resetCredentials(r)}
                          className="text-xs font-medium px-2.5 py-1.5 rounded-md border border-borderc text-muted hover:bg-base"
                        >
                          {t('admin.users.resetPassword')}
                        </button>
                      )}
                    </div>
                  ),
                },
              ]}
              rows={items}
            />
            <p className="text-sm text-muted">{t('admin.users.usersTotal', { count: total })}</p>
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
  const { t } = useTranslation()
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
      push(t('admin.users.userCreated'), 'success')
      onCreated?.()
    } catch (err) {
      if (err.isValidation) setFieldErrors(err.fieldErrorMap())
      push(getErrorMessage(err), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('admin.users.createUserTitle')}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label={t('admin.users.fullName')} required hint={fieldErrors.name}><Input required value={form.name} onChange={e => set('name', e.target.value)} /></Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label={t('common.email')} hint={fieldErrors.email}><Input type="email" value={form.email} onChange={e => set('email', e.target.value)} /></Field>
          <Field label={t('common.phone')} hint={fieldErrors.phone}><Input value={form.phone} onChange={e => set('phone', e.target.value)} /></Field>
        </div>
        <Field label={t('common.role')} required>
          <Select value={form.role} onChange={e => set('role', e.target.value)}>
            {STAFF_ROLES.map(r => <option key={r} value={r}>{t(`roles.${r}`)}</option>)}
          </Select>
        </Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label={t('common.department')}><Input value={form.department} onChange={e => set('department', e.target.value)} /></Field>
          <Field label={t('admin.users.designation')}><Input value={form.designation} onChange={e => set('designation', e.target.value)} /></Field>
        </div>
        <Field label={t('admin.users.tempPassword')} required hint={fieldErrors.tempPassword || t('admin.users.tempPasswordHint')}>
          <Input required value={form.tempPassword} onChange={e => set('tempPassword', e.target.value)} minLength={10} />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" disabled={submitting}>{submitting ? t('admin.users.creating') : t('admin.users.createUser').replace('+ ', '')}</Button>
        </div>
      </form>
    </Modal>
  )
}
