import React, { useState } from 'react'
import { useAuth } from '../demo/store/AuthContext.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'
import * as authService from '../api/authService.js'
import { setAccessToken } from '../api/client.js'
import { getErrorMessage } from '../api/errors.js'
import { Field, Input, Button } from './FormField.jsx'

// Full-screen lock screen for the Billing role — see blueprint §2 "BILLING
// SECURITY". Renders on top of (and visually obscures) the billing UI; it
// never unmounts the page underneath, so in-progress form state survives
// unlock.
//
// Step 14G: the original demo unlock compared the typed value against
// `currentUser.password`/`currentUser.pin` — fields the real backend user
// object never carries (no plaintext password is ever kept anywhere after
// login, and the User model has no `pin` field), so that check could never
// succeed once real auth replaced the mock store. Unlock now re-verifies
// the typed password against the real backend via the same
// authService.login() used at sign-in — this is a genuine server-side
// check, not a client-side comparison, and is a strictly stronger
// guarantee than the demo version it replaces. It intentionally does not
// change the session/permission model otherwise: a successful re-login
// simply confirms the current user's own password and refreshes the
// in-memory access token to match the rotated refresh cookie.
export default function BillingLockOverlay({ onUnlock }) {
  const { currentUser } = useAuth()
  const { t } = useTranslation()
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [verifying, setVerifying] = useState(false)

  async function handleUnlock(e) {
    e.preventDefault()
    if (!value) return
    setVerifying(true)
    setError('')
    try {
      const identifier = currentUser.email || currentUser.phone
      const { accessToken } = await authService.login(identifier, value)
      setAccessToken(accessToken)
      setValue('')
      onUnlock()
    } catch (err) {
      setError(err.isUnauthorized ? t('billing.wrongCredentials') : getErrorMessage(err))
    } finally {
      setVerifying(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-ink/95 backdrop-blur-md px-4">
      <div className="w-full max-w-sm bg-surface rounded-2xl shadow-2xl p-7 text-center">
        <div className="w-14 h-14 rounded-full bg-danger-tint text-danger flex items-center justify-center text-2xl mx-auto mb-4" aria-hidden>🔒</div>
        <h2 className="font-display text-xl font-semibold text-ink mb-1.5">{t('billing.lockTitle')}</h2>
        <p className="text-sm text-muted mb-6">{t('billing.lockMessage')}</p>

        <form onSubmit={handleUnlock} className="flex flex-col gap-3 text-left">
          <Field label={t('billing.enterPassword')}>
            <Input type="password" autoFocus value={value} onChange={e => setValue(e.target.value)} placeholder="••••••••" disabled={verifying} />
          </Field>
          {error && <p className="text-sm text-danger">{error}</p>}
          <Button type="submit" className="w-full mt-1" disabled={verifying || !value}>{verifying ? t('common.loading') : t('billing.unlock')}</Button>
        </form>
      </div>
    </div>
  )
}
