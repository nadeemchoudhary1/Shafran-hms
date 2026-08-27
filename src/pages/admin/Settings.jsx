import React, { useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useToast } from '../../components/Toast.jsx'
import { useTranslation, LANGUAGES } from '../../i18n/I18nContext.jsx'

export default function AdminSettings() {
  const { resetDemo } = useActions()
  const { push } = useToast()
  const { t } = useTranslation()
  const [confirming, setConfirming] = useState(false)

  function handleReset() {
    resetDemo()
    push('Demo data has been reset to its original state.', 'success')
    setConfirming(false)
  }

  return (
    <Layout title={t('nav.settings')}>
      <div className="flex flex-col gap-5 max-w-2xl">
        <section className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
          <h3 className="font-display font-semibold text-ink mb-2">About This Demo</h3>
          <p className="text-sm text-muted leading-relaxed">
            Shafran Hospital HMS — interactive frontend demo. All data is mock/dummy and lives in your
            browser's local storage; nothing is sent to a real server yet. See the README for the
            planned MERN (MongoDB, Express, React, Node) + Firebase Storage backend migration path.
          </p>
        </section>

        <section className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
          <h3 className="font-display font-semibold text-ink mb-2">Languages</h3>
          <p className="text-sm text-muted mb-1">This demo supports {LANGUAGES.length} languages: {LANGUAGES.map(l => t(l.labelKey)).join(', ')}.</p>
          <p className="text-xs text-muted">Switch language from the selector in the header — it applies instantly across the whole app.</p>
        </section>

        <section className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
          <h3 className="font-display font-semibold text-ink mb-2">Reset Demo Data</h3>
          <p className="text-sm text-muted mb-4">
            Restores every module (patients, appointments, billing, inventory, radiology, IPD/OPD, tasks) to its
            original seeded state. This cannot be undone.
          </p>
          {!confirming ? (
            <Button variant="danger" onClick={() => setConfirming(true)}>Reset Demo Data</Button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-sm text-ink">Are you sure?</span>
              <Button variant="danger" onClick={handleReset}>Yes, reset everything</Button>
              <Button variant="secondary" onClick={() => setConfirming(false)}>{t('common.cancel')}</Button>
            </div>
          )}
        </section>
      </div>
    </Layout>
  )
}
