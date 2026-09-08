import React from 'react'
import Layout from './Layout.jsx'
import BillingLockOverlay from './BillingLockOverlay.jsx'
import { useInactivityLock } from '../hooks/useInactivityLock.js'
import { useTranslation } from '../i18n/I18nContext.jsx'
import { Button } from './FormField.jsx'

// Drop-in replacement for Layout on every Billing page — adds the 5-minute
// inactivity lock (blueprint §2 "BILLING SECURITY"). The overlay renders on
// top without unmounting `children`, so any in-progress invoice/payment form
// state is still there after unlock.
export default function BillingLayout({ title, children }) {
  const { t } = useTranslation()
  const { locked, lockNow, unlock } = useInactivityLock(true)

  return (
    <Layout title={title}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
        <p className="text-[11px] text-muted">{t('billing.autoLockNotice')}</p>
        <Button variant="secondary" onClick={lockNow}>🔒 {t('billing.lockNow')}</Button>
      </div>
      <div className="mt-4">{children}</div>
      {locked && <BillingLockOverlay onUnlock={unlock} />}
    </Layout>
  )
}
