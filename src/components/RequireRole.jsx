import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../demo/store/AuthContext.jsx'
import { ROLE_HOME } from '../utils/permissions.js'

// Authentication ("is anyone logged in?") vs authorization ("is THIS
// user allowed here?") — both checked here, but neither is the real
// security boundary (§5). Every API call this page makes still goes
// through the backend's own requireAuth/requirePermission middleware,
// which is authoritative; this component only avoids flashing a page a
// user isn't meant to see before the backend would reject its first
// request anyway.
//
// `permission` is optional and additive to the existing `role` gate —
// most routes only need the role check (routes already map 1:1 to
// backend roles), but a route can also require a specific effective
// permission (e.g. an admin-only sub-page) via `permission="tasks.assign"`.
export default function RequireRole({ role, permission, children }) {
  const { currentUser, loading, hasPermission } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-base">
        <div className="w-8 h-8 rounded-full border-2 border-brand/30 border-t-brand animate-spin" aria-label="Loading" />
      </div>
    )
  }

  if (!currentUser) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  if (currentUser.role !== role) {
    return <Navigate to={ROLE_HOME[currentUser.role]} replace />
  }
  if (permission && !hasPermission(permission)) {
    return <Navigate to={ROLE_HOME[currentUser.role]} replace />
  }
  return children
}
