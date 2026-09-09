// Real authentication state, wired to the backend built in Steps 1-13
// (Step 14 §3/§4). Kept at this existing path/export names
// (AuthProvider/useAuth) deliberately — 24 files already import from
// here, and relocating it would be a pure file-move with no functional
// benefit, so it stays put rather than churning every consumer's import
// path. It no longer touches the demo store (`useStore()`) at all.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as authService from '../../api/authService.js'
import { setAccessToken, setSessionExpiredHandler } from '../../api/client.js'
import { getErrorMessage } from '../../api/errors.js'

const AuthContext = createContext(null)

// Normalizes the backend's user shape (Mongo `_id`, `effectivePermissions`)
// into what every existing component already expects (`id`, `role`,
// `name`, `initials`) plus a `permissions` array for the new
// permission-aware UI helpers below.
const normalizeUser = (user) => ({
  ...user,
  id: user._id,
  permissions: user.effectivePermissions || [],
})

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const applySession = useCallback((accessToken, user) => {
    setAccessToken(accessToken)
    setCurrentUser(user ? normalizeUser(user) : null)
  }, [])

  const clearSession = useCallback(() => {
    setAccessToken(null)
    setCurrentUser(null)
  }, [])

  // Session restoration (§3: "restore authenticated session where
  // supported"): the access token only ever lives in memory, so a hard
  // page refresh loses it — but the httpOnly refresh cookie survives.
  // On mount, silently try to trade it for a fresh access token before
  // deciding the user is logged out. authService.refresh() routes
  // through client.js's de-duplicated refreshSession(), so React 18
  // StrictMode double-invoking this effect in development is safe — both
  // invocations share one physical request instead of racing against the
  // backend's single-use rotating refresh token.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        await authService.refresh()
        if (cancelled) return
        const user = await authService.getCurrentUser()
        if (cancelled) return
        setCurrentUser(normalizeUser(user))
      } catch {
        if (!cancelled) clearSession()
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [clearSession])

  // Wired into the API client so a 401 that survives its own internal
  // refresh-then-retry attempt (deep inside any service call) clears the
  // session the same way everywhere.
  useEffect(() => {
    setSessionExpiredHandler(() => clearSession())
  }, [clearSession])

  const login = useCallback(async (identifier, password) => {
    try {
      const { accessToken, user } = await authService.login(identifier, password)
      applySession(accessToken, user)
      return { ok: true, user: normalizeUser(user) }
    } catch (err) {
      // `error` (already resolved to the current language, kept for any
      // other/older consumer) sits alongside `errorCode`/`params` — the
      // raw, language-neutral form a caller should prefer to store in
      // state and re-translate at render time, so a language switch
      // after a failed login re-translates the visible message instead
      // of leaving it stuck in whatever language was active when the
      // error first occurred (i18n completion — Phase 18).
      return { ok: false, error: getErrorMessage(err), errorCode: err.errorCode, params: err.params }
    }
  }, [applySession])

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } catch {
      // Already-expired/invalid session — clear local state regardless.
    }
    clearSession()
  }, [clearSession])

  const hasPermission = useCallback(
    (key) => !!currentUser?.permissions?.includes(key),
    [currentUser],
  )

  const hasAnyPermission = useCallback(
    (keys) => keys.some((key) => currentUser?.permissions?.includes(key)),
    [currentUser],
  )

  const value = useMemo(
    () => ({ currentUser, loading, login, logout, hasPermission, hasAnyPermission }),
    [currentUser, loading, login, logout, hasPermission, hasAnyPermission],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
