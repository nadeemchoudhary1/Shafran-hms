import React, { createContext, useContext, useEffect, useState } from 'react'
import { users } from '../data/users.js'
import { useStore } from './StoreContext.jsx'

const AuthContext = createContext(null)
const SESSION_KEY = 'shafran-demo-session'

export function AuthProvider({ children }) {
  const { state } = useStore()
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  })

  useEffect(() => {
    if (currentUser) localStorage.setItem(SESSION_KEY, JSON.stringify(currentUser))
    else localStorage.removeItem(SESSION_KEY)
  }, [currentUser])

  // Accepts either an email or a phone number — patients who self-register
  // may not remember which one they used. Static `users` covers seeded staff
  // + the one demo patient; `state.accounts` covers self-registered patients
  // created at runtime (see blueprint §3/§5).
  function login(identifier, password) {
    const id = identifier.trim().toLowerCase()
    const match = users.find(u => u.email.toLowerCase() === id && u.password === password)
      || state.accounts.find(a => (a.email?.toLowerCase() === id || a.phone === identifier.trim()) && a.password === password)
    if (!match) return { ok: false, error: 'Invalid email/phone or password. Check the demo credentials below.' }
    setCurrentUser(match)
    return { ok: true, user: match }
  }

  function loginAsRole(role) {
    const match = users.find(u => u.role === role)
    if (match) setCurrentUser(match)
  }

  function logout() {
    setCurrentUser(null)
  }

  return (
    <AuthContext.Provider value={{ currentUser, login, loginAsRole, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
