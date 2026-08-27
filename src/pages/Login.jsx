import React, { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../demo/store/AuthContext.jsx'
import { users } from '../demo/data/users.js'
import { ROLE_HOME } from '../utils/permissions.js'
import { Button, Field, Input } from '../components/FormField.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'

export default function Login() {
  const { login, currentUser } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  // Navigating during render (rather than in an effect) can silently fail to
  // commit on a hard navigation to /login while already authenticated.
  useEffect(() => {
    if (currentUser) navigate(ROLE_HOME[currentUser.role], { replace: true })
  }, [currentUser])

  if (currentUser) return null

  function handleSubmit(e) {
    e.preventDefault()
    const result = login(email, password)
    if (!result.ok) {
      setError(t('auth.invalidCredentials'))
      return
    }
    const dest = location.state?.from || ROLE_HOME[result.user.role]
    navigate(dest, { replace: true })
  }

  function quickFill(u) {
    setEmail(u.email)
    setPassword(u.password)
    setError('')
  }

  return (
    <div className="min-h-screen bg-ink flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-4xl grid lg:grid-cols-2 bg-surface rounded-2xl overflow-hidden shadow-2xl">
        <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-brand-dark to-ink p-10 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-lg bg-saffron flex items-center justify-center font-display font-bold text-ink text-lg">S</div>
            <span className="font-display font-semibold text-lg">Shafran Hospital</span>
          </div>
          <div>
            <p className="font-display text-2xl font-semibold leading-snug mb-3">One connected system for every department.</p>
            <p className="text-sm text-white/70 leading-relaxed">Reception, doctors, laboratory, pharmacy, staff and patients — all working from a single, real-time hospital record.</p>
          </div>
          <p className="text-xs text-white/40 font-mono">Hospital Management System — Interactive Demo</p>
        </div>

        <div className="p-7 sm:p-10 flex flex-col justify-center">
          <div className="flex items-center gap-2.5 mb-8 lg:hidden">
            <div className="w-9 h-9 rounded-lg bg-saffron flex items-center justify-center font-display font-bold text-ink">S</div>
            <span className="font-display font-semibold text-lg text-ink">Shafran Hospital</span>
          </div>

          <h1 className="font-display text-2xl font-semibold text-ink mb-1">{t('auth.signInTitle')}</h1>
          <p className="text-sm text-muted mb-6">{t('auth.signInSubtitle')}</p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Field label={t('auth.emailOrPhone')} required>
              <Input type="text" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@shafran-demo.com or +992 ..." autoComplete="username" />
            </Field>
            <Field label={t('auth.password')} required>
              <Input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
            </Field>
            {error && <p className="text-sm text-danger">{error}</p>}
            <Button type="submit" className="w-full mt-1">{t('auth.login')}</Button>
            <Button type="button" variant="secondary" className="w-full" onClick={() => navigate('/register')}>{t('auth.createPatientAccount')}</Button>
          </form>

          <div className="mt-7 pt-6 border-t border-borderc">
            <p className="text-xs font-medium text-muted uppercase tracking-wide mb-2.5">{t('auth.demoAccountsLabel')}</p>
            <div className="grid grid-cols-2 gap-2">
              {users.map(u => (
                <button
                  key={u.id}
                  onClick={() => quickFill(u)}
                  type="button"
                  className="text-left px-3 py-2 rounded-lg border border-borderc hover:border-brand hover:bg-brand-tint/40 transition-colors"
                >
                  <span className="block text-xs font-semibold text-ink">{t(`roles.${u.role}`)}</span>
                  <span className="block text-[11px] text-muted font-mono truncate">{u.email}</span>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-muted mt-2.5">{t('auth.demoPasswordNote')} <span className="font-mono">demo123</span></p>
          </div>
        </div>
      </div>
    </div>
  )
}
