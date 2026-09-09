import React, { useCallback, useEffect, useMemo, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import Tabs from '../../components/Tabs.jsx'
import { Button } from '../../components/FormField.jsx'
import { useToast } from '../../components/Toast.jsx'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import * as userService from '../../api/userService.js'
import { getErrorMessage } from '../../api/errors.js'
import { ROLE_LABELS } from '../../utils/permissions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Issue 4 — Admin "Roles & Permissions". Built entirely around the
// existing backend permission architecture (Permission/Role models,
// GET /permissions, GET /permissions/roles, PATCH /permissions/roles/:role
// — all already implemented, gated by permissions.view/permissions.manage
// server-side). This page invents nothing: it reads the real Permission
// catalog and Role documents and writes back only `defaultPermissions`.
// Per-user overrides (updateUserPermissions/resetUserPermissions) are a
// completely separate, untouched mechanism — the backend's own
// effectivePermissions = role defaults ∪ overrides.add − overrides.remove
// model is what actually combines the two; this page only ever edits the
// role-defaults half of that formula.
const ROLE_ORDER = ['admin', 'receptionist', 'doctor', 'lab', 'radiology', 'pharmacist', 'nursing', 'billing', 'worker', 'patient']

// Cosmetic grouping labels only — the underlying `resource` string (the
// part of a permission key before its first dot) always comes from the
// real Permission catalog; this just humanizes a few for display.
const RESOURCE_LABELS = {
  patients: 'Patients',
  appointments: 'Appointments',
  visits: 'Visits',
  consultations: 'Consultations',
  diagnoses: 'Diagnoses',
  lab: 'Laboratory',
  radiology: 'Radiology',
  pharmacy: 'Pharmacy',
  hospital_inventory: 'Hospital Inventory',
  ipd: 'IPD / Wards',
  billing: 'Billing',
  tasks: 'Tasks',
  followups: 'Follow-ups',
  files: 'Files',
  notifications: 'Notifications',
  users: 'Users',
  permissions: 'Permissions',
  audit: 'Audit Logs',
  reports: 'Reports',
  settings: 'Settings',
}
const humanizeResource = (resource) => RESOURCE_LABELS[resource] || resource.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())

// Never grantable/removable through this UI — the backend re-adds these
// unconditionally for the admin role's own defaults on every save
// (permissionService.updateRoleDefaults), so showing them as freely
// toggleable would be misleading; shown locked-on instead.
const PROTECTED_PREFIXES = ['users.', 'permissions.']
const isProtected = (key) => PROTECTED_PREFIXES.some(p => key.startsWith(p))

export default function AdminRolesPermissions() {
  const { hasPermission } = useAuth()
  const { push } = useToast()
  const { t } = useTranslation()
  const canManage = hasPermission('permissions.manage')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [roles, setRoles] = useState([])
  const [catalog, setCatalog] = useState([])
  const [activeRole, setActiveRole] = useState(null)
  const [selected, setSelected] = useState(new Set())
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [roleList, permList] = await Promise.all([
        userService.listRoles(),
        userService.listPermissionCatalog(),
      ])
      const sorted = [...roleList].sort((a, b) => ROLE_ORDER.indexOf(a.key) - ROLE_ORDER.indexOf(b.key))
      setRoles(sorted)
      setCatalog(permList)
      setActiveRole(prev => prev && sorted.some(r => r.key === prev) ? prev : sorted[0]?.key)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const currentRole = roles.find(r => r.key === activeRole)

  // Reset the working checkbox selection whenever the selected role (or
  // freshly-loaded role data) changes — never carry edits across roles.
  useEffect(() => {
    if (currentRole) setSelected(new Set(currentRole.defaultPermissions))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentRole?._id, currentRole?.defaultPermissions?.join(',')])

  const grouped = useMemo(() => {
    const byResource = {}
    for (const p of catalog) {
      (byResource[p.resource] = byResource[p.resource] || []).push(p)
    }
    return Object.entries(byResource).sort(([a], [b]) => humanizeResource(a).localeCompare(humanizeResource(b)))
  }, [catalog])

  const isDirty = currentRole && (
    selected.size !== currentRole.defaultPermissions.length ||
    currentRole.defaultPermissions.some(k => !selected.has(k))
  )

  // Patient accounts aren't provisioned/managed as staff — role-management
  // is meaningless for it (per the Step 4 brief: "Patient may be
  // non-editable for role-management purposes"). Still viewable, never
  // editable, regardless of the admin's own permissions.
  const editable = canManage && currentRole && currentRole.key !== 'patient'

  function toggle(key) {
    if (!editable || isProtected(key)) return
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function resetChanges() {
    if (currentRole) setSelected(new Set(currentRole.defaultPermissions))
  }

  async function save() {
    if (!currentRole) return
    setSaving(true)
    try {
      const updated = await userService.updateRolePermissions(currentRole.key, Array.from(selected))
      setRoles(list => list.map(r => (r.key === updated.key ? updated : r)))
      push(t('admin.rolesPermissions.permissionsUpdated', { role: t(`roles.${currentRole.key}`) }), 'success')
    } catch (err) {
      push(getErrorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Layout title={t('nav.rolesPermissions')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('nav.rolesPermissions')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('common.retry')}</Button>
      </Layout>
    )
  }

  return (
    <Layout title={t('nav.rolesPermissions')}>
      <div className="flex flex-col gap-4">
        <Tabs
          tabs={roles.map(r => ({ key: r.key, label: t(`roles.${r.key}`) }))}
          active={activeRole}
          onChange={setActiveRole}
        />

        {currentRole && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">{t(`roles.${currentRole.key}`)}</h2>
                <p className="text-sm text-muted">
                  {currentRole.key === 'patient'
                    ? 'Patient accounts are not managed through role permissions.'
                    : `${selected.size} of ${catalog.length} permissions enabled by default for this role.`}
                </p>
              </div>
              {editable && (
                <div className="flex items-center gap-2">
                  {isDirty && <Button variant="secondary" onClick={resetChanges} disabled={saving}>Discard changes</Button>}
                  <Button onClick={save} disabled={!isDirty || saving}>{saving ? 'Saving…' : 'Save Changes'}</Button>
                </div>
              )}
            </div>

            {!canManage && (
              <p className="text-xs text-muted bg-base/60 border border-borderc rounded-lg px-3 py-2">
                You have view-only access to role permissions (requires the permissions.manage permission to edit).
              </p>
            )}

            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {grouped.map(([resource, perms]) => (
                <div key={resource} className="bg-surface border border-borderc rounded-xl p-4 shadow-card">
                  <h3 className="font-display text-sm font-semibold text-ink mb-3">{humanizeResource(resource)}</h3>
                  <div className="flex flex-col gap-2">
                    {perms.map(p => {
                      const protectedKey = isProtected(p.key)
                      const checked = selected.has(p.key) || (protectedKey && currentRole.key === 'admin')
                      const disabled = !editable || (protectedKey && currentRole.key === 'admin')
                      return (
                        <label key={p.key} className={"flex items-start gap-2 text-sm " + (disabled ? 'opacity-70' : 'cursor-pointer')}>
                          <input
                            type="checkbox"
                            className="mt-0.5"
                            checked={checked}
                            disabled={disabled}
                            onChange={() => toggle(p.key)}
                          />
                          <span>
                            <span className="block text-ink">{p.description || p.key}</span>
                            <span className="block text-xs text-muted font-mono">{p.key}</span>
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </Layout>
  )
}
