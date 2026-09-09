import React, { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../demo/store/AuthContext.jsx'
import { ROLE_HOME } from '../utils/permissions.js'
import { Button, Field, Input } from '../components/FormField.jsx'
import LanguageSwitcher from '../components/LanguageSwitcher.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'

export default function Login() {
  const { login, currentUser } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  // Stores the raw, language-neutral form of a failed-login error (an
  // errorCode + interpolation params, or a pre-resolved fallback string
  // for the rare case no errorCode came back) rather than an
  // already-translated string — so switching language after a failed
  // login re-translates the visible message on the very next render
  // instead of leaving it stuck in whichever language was active when
  // the error first occurred (i18n completion — Phase 18).
  const [loginError, setLoginError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  // Navigating during render (rather than in an effect) can silently fail to
  // commit on a hard navigation to /login while already authenticated.
  useEffect(() => {
    if (currentUser) navigate(ROLE_HOME[currentUser.role], { replace: true })
  }, [currentUser])

  if (currentUser) return null

  async function handleSubmit(e) {
    e.preventDefault()
    setLoginError(null)
    setSubmitting(true)
    const result = await login(email, password)
    setSubmitting(false)
    if (!result.ok) {
      setLoginError(result.errorCode ? { code: result.errorCode, params: result.params } : { fallback: result.error })
      return
    }
    const dest = location.state?.from || ROLE_HOME[result.user.role]
    navigate(dest, { replace: true })
  }

  const errorMessage = loginError
    ? loginError.code
      ? t(`errors.${loginError.code}`, loginError.params)
      : loginError.fallback || t('auth.invalidCredentials')
    : null

  return (
    <div className="min-h-screen bg-ink flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-4xl grid lg:grid-cols-2 bg-surface rounded-2xl overflow-hidden shadow-2xl">
        <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-brand-dark to-ink p-10 text-white">
          <div className="flex items-center gap-2.5">
            <div className="shrink-0 bg-white rounded-lg p-1.5">
              <img src="/favicon.png" alt="Shafran Medical Center" className="h-9 w-auto object-contain" />
            </div>
            <span className="font-display font-semibold text-lg">Shafran Hospital</span>
          </div>
          <div>
            <p className="font-display text-2xl font-semibold leading-snug mb-3">{t('auth.tagline')}</p>
            <p className="text-sm text-white/70 leading-relaxed">{t('auth.taglineDescription')}</p>
          </div>
          <p className="text-xs text-white/40 font-mono">{t('auth.demoLabel')}</p>
        </div>

        <div className="p-7 sm:p-10 flex flex-col justify-center">
          <div className="flex items-center justify-between gap-2.5 mb-8 lg:hidden">
            <div className="flex items-center gap-2.5">
              <img src="/favicon.png" alt="Shafran Medical Center" className="h-9 w-auto object-contain" />
              <span className="font-display font-semibold text-lg text-ink">Shafran Hospital</span>
            </div>
            <LanguageSwitcher />
          </div>

          <div className="hidden lg:flex justify-end mb-2">
            <LanguageSwitcher />
          </div>

          <h1 className="font-display text-2xl font-semibold text-ink mb-1">{t('auth.signInTitle')}</h1>
          <p className="text-sm text-muted mb-6">{t('auth.signInSubtitle')}</p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Field label={t('auth.emailOrPhone')} required>
              <Input type="text" required value={email} onChange={e => setEmail(e.target.value)} placeholder={t('auth.emailOrPhonePlaceholder')} autoComplete="username" />
            </Field>
            <Field label={t('auth.password')} required>
              <Input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
            </Field>
            {errorMessage && <p className="text-sm text-danger">{errorMessage}</p>}
            <Button type="submit" className="w-full mt-1" disabled={submitting}>
              {submitting ? t('common.loading') : t('auth.login')}
            </Button>
            <Button type="button" variant="secondary" className="w-full" onClick={() => navigate('/register')}>{t('auth.createPatientAccount')}</Button>
          </form>
        </div>
      </div>
    </div>
  )
}
