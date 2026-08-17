import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../demo/store/AuthContext.jsx'
import { ROLE_HOME } from '../utils/permissions.js'

export default function RequireRole({ role, children }) {
  const { currentUser } = useAuth()
  const location = useLocation()

  if (!currentUser) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  if (currentUser.role !== role) {
    return <Navigate to={ROLE_HOME[currentUser.role]} replace />
  }
  return children
}
