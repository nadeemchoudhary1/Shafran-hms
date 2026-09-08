// Admin user-management + permission-catalog API (Step 13). Backend
// remains authoritative for every safeguard here (last-admin protection,
// self-role/self-permission blocks, protected-permission gating) — this
// layer never re-implements or second-guesses those rules, it just
// surfaces whatever the backend allows or rejects.
import { api } from './client.js'

export const listUsers = async ({ q, role, department, status, page = 1, limit = 20 } = {}) => {
  const { data } = await api.get('/users', { q, role, department, status, page, limit })
  return data // { items, page, limit, total }
}

export const getUser = async (id) => {
  const { data } = await api.get(`/users/${id}`)
  return data.user
}

export const createUser = async (payload) => {
  const { data } = await api.post('/users', payload)
  return data.user
}

export const updateUser = async (id, updates) => {
  const { data } = await api.patch(`/users/${id}`, updates)
  return data.user
}

export const updateUserStatus = async (id, isActive) => {
  const { data } = await api.patch(`/users/${id}/status`, { isActive })
  return data.user
}

export const updateUserRole = async (id, role) => {
  const { data } = await api.patch(`/users/${id}/role`, { role })
  return data.user
}

export const updateUserPermissions = async (id, add = [], remove = []) => {
  const { data } = await api.patch(`/users/${id}/permissions`, { add, remove })
  return data.user
}

export const resetUserPermissions = async (id) => {
  const { data } = await api.post(`/users/${id}/permissions/reset`, {})
  return data.user
}

export const resetUserCredentials = async (id) => {
  const { data } = await api.post(`/users/${id}/reset-credentials`, {})
  return data // { tempPassword } — show once, never persisted client-side
}

export const listPermissionCatalog = async () => {
  const { data } = await api.get('/permissions')
  return data.permissions // [{ key, resource, action, description }]
}

// Issue 4 — Admin Roles & Permissions. Role *defaults* (not per-user
// overrides, which stay untouched via updateUserPermissions/
// resetUserPermissions above). GET /permissions/roles and PATCH
// /permissions/roles/:role are both gated server-side by
// permissions.view/permissions.manage respectively (admin-only by
// default) — this layer adds no authorization logic of its own.
export const listRoles = async () => {
  const { data } = await api.get('/permissions/roles')
  return data.roles // [{ _id, key, label, defaultPermissions, protected }]
}

export const updateRolePermissions = async (roleKey, defaultPermissions) => {
  const { data } = await api.patch(`/permissions/roles/${roleKey}`, { defaultPermissions })
  return data.role
}
