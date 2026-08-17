import React, { createContext, useContext, useEffect, useState } from 'react'
import { users } from '../data/users.js'

const AuthContext = createContext(null)
const SESSION_KEY = 'shafran-demo-session'

export function AuthProvider({ children }) {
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

  function login(email, password) {
    const match = users.find(u => u.email.toLowerCase() === email.trim().toLowerCase() && u.password === password)
    if (!match) return { ok: false, error: 'Invalid email or password. Check the demo credentials below.' }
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
