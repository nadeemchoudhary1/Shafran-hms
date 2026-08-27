import React, { useState } from 'react'
import { useAuth } from '../demo/store/AuthContext.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'
import { Field, Input, Button } from './FormField.jsx'

// Full-screen lock screen for the Billing role — see blueprint §2 "BILLING
// SECURITY". Renders on top of (and visually obscures) the billing UI; it
// never unmounts the page underneath, so in-progress form state survives
// unlock. DEMO ONLY: unlock checks the demo password/PIN client-side. A real
// build must verify this server-side against the active session.
export default function BillingLockOverlay({ onUnlock }) {
  const { currentUser } = useAuth()
  const { t } = useTranslation()
  const [value, setValue] = useState('')
  const [error, setError] = useState('')

  function handleUnlock(e) {
    e.preventDefault()
    if (value === currentUser.password || (currentUser.pin && value === currentUser.pin)) {
      setValue('')
      setError('')
      onUnlock()
    } else {
      setError(t('billing.wrongCredentials'))
    }
  }

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-ink/95 backdrop-blur-md px-4">
      <div className="w-full max-w-sm bg-surface rounded-2xl shadow-2xl p-7 text-center">
        <div className="w-14 h-14 rounded-full bg-danger-tint text-danger flex items-center justify-center text-2xl mx-auto mb-4" aria-hidden>🔒</div>
        <h2 className="font-display text-xl font-semibold text-ink mb-1.5">{t('billing.lockTitle')}</h2>
        <p className="text-sm text-muted mb-6">{t('billing.lockMessage')}</p>

        <form onSubmit={handleUnlock} className="flex flex-col gap-3 text-left">
          <Field label={t('billing.enterPassword')} hint={t('billing.enterPin')}>
            <Input type="password" autoFocus value={value} onChange={e => setValue(e.target.value)} placeholder="••••••••" />
          </Field>
          {error && <p className="text-sm text-danger">{error}</p>}
          <Button type="submit" className="w-full mt-1">{t('billing.unlock')}</Button>
        </form>

        <p className="text-[11px] text-muted mt-6 leading-relaxed">{t('billing.demoSecurityNotice')}</p>
      </div>
    </div>
  )
}
