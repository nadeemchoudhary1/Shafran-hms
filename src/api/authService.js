// Thin wrapper over /api/auth — mirrors the backend's actual auth flow
// (Step 2) exactly: short-lived JWT access token returned in the login
// response body (kept in-memory only, see api/client.js), a long-lived
// refresh token in an httpOnly cookie the browser manages automatically
// (never touched by JS). No parallel auth system.
import { api, refreshSession } from './client.js'

export const login = async (identifier, password) => {
  const { data } = await api.post('/auth/login', { identifier, password })
  return data // { accessToken, user }
}

// Routes through the client's de-duplicated refresh — see client.js's
// refreshSession() for why (rotating single-use refresh tokens + React
// StrictMode's double-invoked effects make a naive per-caller POST
// unsafe).
export const refresh = () => refreshSession()

export const logout = () => api.post('/auth/logout', {})

export const getCurrentUser = async () => {
  const { data } = await api.get('/auth/me')
  return data.user
}

export const registerPatient = async (patientForm, accountForm, createNewAnyway) => {
  const { data } = await api.post('/auth/register-patient', { patientForm, accountForm, createNewAnyway })
  return data // { patient, user }
}
