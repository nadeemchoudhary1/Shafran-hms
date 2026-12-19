// Centralized API client (Step 14 §1/§31). Every request to the backend
// (Steps 1-13) goes through here — no component/service should call
// fetch()/axios directly. Handles: base URL, JSON body/parsing,
// credentials (the httpOnly refresh cookie), the in-memory access token,
// timeouts, 401 (silent refresh-then-retry, else clear session), and
// normalized errors (see ./errors.js) so every caller handles failures
// the same way.

import { ApiError, NetworkError, TimeoutError } from './errors.js'
import { translate } from '../i18n/I18nContext.jsx'
//http://localhost:5000
// const BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/$/, '')

// const BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'https://shafran-hms.onrender.com/api').replace(/\/$/, '')
const BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'https://shafran-hms-sc6l.onrender.com/api').replace(/\/$/, '')
const DEFAULT_TIMEOUT_MS = 20000

// In-memory only — the access token is deliberately never written to
// localStorage/sessionStorage (§30: "tokens exposed to components" /
// "sensitive data exposed in localStorage unnecessarily"). It lives only
// for the lifetime of the tab; a hard refresh re-derives it via the
// httpOnly refresh cookie through /auth/refresh (see AuthContext).
let accessToken = null
export const setAccessToken = (token) => { accessToken = token }
export const getAccessToken = () => accessToken

// Set by AuthContext so the client can clear React auth state when a
// session turns out to be unrecoverable, without importing the auth
// context here and creating a circular dependency.
let onSessionExpired = () => {}
export const setSessionExpiredHandler = (fn) => { onSessionExpired = fn }

const withTimeout = (ms) => {
  const controller = new AbortController()
  const id = setTimeout(() => controller.abort(), ms)
  return { signal: controller.signal, cancel: () => clearTimeout(id) }
}

// The backend's refresh token is single-use/rotating (Step 2) — every
// call to POST /auth/refresh revokes the presented cookie and issues a
// fresh one. That makes de-duplication mandatory, not just an
// optimization: React 18 StrictMode double-invokes effects in
// development, and AuthContext's session-restore effect calls this on
// mount — two concurrent physical requests would race, the second
// always failing against an already-rotated token and (without this
// guard) clobbering the session the first one just established. Every
// caller (session restore, the 401-retry path below) shares this single
// in-flight promise instead of each firing its own request.
let refreshInFlight = null
export const refreshSession = () => {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const res = await fetch(`${BASE_URL}/auth/refresh`, { method: 'POST', credentials: 'include' })
      const payload = await res.json().catch(() => null)
      if (!res.ok) {
        throw new ApiError({ status: res.status, message: payload?.message || 'Session refresh failed', errorCode: payload?.errorCode, params: payload?.params })
      }
      setAccessToken(payload.data.accessToken)
      return payload.data
    })().finally(() => { refreshInFlight = null })
  }
  return refreshInFlight
}

/**
 * @param {string} path e.g. '/patients' (relative to VITE_API_BASE_URL)
 * @param {object} [options]
 * @param {string} [options.method]
 * @param {object} [options.body] JSON-serializable body, or a FormData
 *   instance for multipart uploads (Content-Type is left for the browser
 *   to set with the correct boundary in that case).
 * @param {object} [options.query] plain object of query params (undefined
 *   values are skipped)
 * @param {boolean} [options.skipAuthRetry] internal — prevents infinite
 *   recursion when this request IS the refresh call itself
 * @param {number} [options.timeoutMs]
 */
export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, query, skipAuthRetry = false, timeoutMs = DEFAULT_TIMEOUT_MS } = options

  const url = new URL(BASE_URL + path)
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value)
    }
  }

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
  const headers = {}
  if (!isFormData && body !== undefined) headers['Content-Type'] = 'application/json'
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`

  const { signal, cancel } = withTimeout(timeoutMs)

  let res
  try {
    res = await fetch(url.toString(), {
      method,
      headers,
      credentials: 'include', // sends/receives the httpOnly refresh cookie
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
      signal,
    })
  } catch (err) {
    cancel()
    if (err.name === 'AbortError') throw new TimeoutError()
    throw new NetworkError(err)
  }
  cancel()

  // A 401 on any authenticated call (except the refresh call itself)
  // gets exactly one silent refresh-then-retry attempt — the access
  // token naturally expires every 15 minutes, and this is what makes
  // that invisible during an active session. If the refresh also fails,
  // the session really is over.
  if (res.status === 401 && !skipAuthRetry && accessToken) {
    try {
      await refreshSession()
      return apiRequest(path, { ...options, skipAuthRetry: true })
    } catch {
      setAccessToken(null)
      onSessionExpired()
    }
  }

  const contentType = res.headers.get('content-type') || ''
  const payload = contentType.includes('application/json') ? await res.json().catch(() => null) : null

  if (!res.ok) {
    if (res.status === 401 && accessToken === null) {
      // Never had a session to begin with (or it was just cleared above)
      // — let callers distinguish this from a genuine permission denial.
      onSessionExpired()
    }
    throw new ApiError({
      status: res.status,
      message: payload?.message || defaultMessageForStatus(res.status),
      errors: payload?.errors,
      data: payload?.data,
      // Backend always attaches a stable errorCode (specific, or a
      // generic 'HTTP_<status>' fallback — see errorHandler.js). getErrorMessage()
      // in errors.js prefers this (translated) over the raw `message` above.
      errorCode: payload?.errorCode || `HTTP_${res.status}`,
      params: payload?.params,
    })
  }

  return payload
}

// Only reached when the backend response body couldn't be parsed at all
// (e.g. a non-JSON 5xx from an intermediary) — the errorCode path above
// covers every normal error response. Localized the same way as
// errors.HTTP_* — see getErrorMessage() in errors.js.
const defaultMessageForStatus = (status) => {
  const key = `errors.HTTP_${status}`
  return translate(key) || translate('errors.HTTP_500') || 'Something went wrong on our end. Please try again shortly.'
}

export const api = {
  get: (path, query) => apiRequest(path, { method: 'GET', query }),
  post: (path, body) => apiRequest(path, { method: 'POST', body }),
  patch: (path, body) => apiRequest(path, { method: 'PATCH', body }),
  put: (path, body) => apiRequest(path, { method: 'PUT', body }),
  delete: (path) => apiRequest(path, { method: 'DELETE' }),
  raw: apiRequest,
}
