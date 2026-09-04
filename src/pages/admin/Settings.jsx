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
          <h3 className="font-display font-semibold text-ink mb-2">About This System</h3>
          <p className="text-sm text-muted leading-relaxed">
            Shafran Hospital HMS. Patients, appointments, clinical records, lab/radiology, pharmacy,
            IPD/OPD, billing, hospital inventory, tasks, notifications and audit logs are all backed by
            the real MongoDB-backed API — actions here are saved to the server, not to this browser.
            A small number of legacy cross-module admin overview pages (Patient Journey, Reports,
            Workflow) still show sample data and are not yet wired to live data.
          </p>
        </section>

        <section className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
          <h3 className="font-display font-semibold text-ink mb-2">Languages</h3>
          <p className="text-sm text-muted mb-1">This demo supports {LANGUAGES.length} languages: {LANGUAGES.map(l => t(l.labelKey)).join(', ')}.</p>
          <p className="text-xs text-muted">Switch language from the selector in the header — it applies instantly across the whole app.</p>
        </section>

        <section className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
          <h3 className="font-display font-semibold text-ink mb-2">Reset Sample Data</h3>
          <p className="text-sm text-muted mb-4">
            Resets only the local sample data still used by the legacy Patient Journey/Reports/Workflow
            overview pages. This does not affect real patients, appointments, billing, inventory, or any
            other data stored on the server.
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
