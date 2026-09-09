import React, { useCallback, useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import EmptyState from '../../components/EmptyState.jsx'
import { Button } from '../../components/FormField.jsx'
import RefreshButton from '../../components/RefreshButton.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import * as prescriptionService from '../../api/prescriptionService.js'
import * as pharmacyService from '../../api/pharmacyService.js'
import { getErrorMessage } from '../../api/errors.js'
import { formatDate, formatDateTime } from '../../utils/dates.js'

// Step 14B/14E — real backend data only. GET /pharmacy/prescriptions
// auto-scopes a patient caller to their own, non-Draft prescriptions.
// The prescribing doctor's name cannot be shown: the endpoint returns a
// raw doctorId (no populate option exists for this list, unlike
// appointments), and the patient role holds no `users.view` permission
// to resolve it — see the Step 14B report's remaining-dependencies list.
// Step 14E: "Medicines Issued" reuses the same GET /pharmacy/issues
// endpoint the pharmacist workflow writes to — auto-scoped to
// `actor.patientId` for a patient caller (patient already holds
// pharmacy.prescriptions.view, which also gates this route) — no second
// dispensing model.
export default function PatientPrescriptions() {
  const { t } = useTranslation()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [prescriptions, setPrescriptions] = useState([])
  const [issues, setIssues] = useState([])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [rxResult, issueResult] = await Promise.allSettled([
        prescriptionService.listMyPrescriptions(),
        pharmacyService.listMedicineIssues({ limit: 50 }),
      ])
      if (rxResult.status === 'fulfilled') setPrescriptions(rxResult.value.items)
      if (issueResult.status === 'fulfilled') setIssues(issueResult.value.items)
      const failed = [rxResult, issueResult].find(r => r.status === 'rejected')
      if (failed) throw failed.reason
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) return <Layout title={t('pageTitles.prescriptions')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('pageTitles.prescriptions')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </Layout>
    )
  }

  return (
    <Layout title={t('pageTitles.prescriptions')}>
      <div className="flex justify-end mb-4"><RefreshButton onRefresh={load} /></div>
      {prescriptions.length === 0 ? (
        <EmptyState title={t('portal.noPrescriptions')} />
      ) : (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-4">
            {prescriptions.map(rx => (
              <div key={rx._id} className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
                <div className="flex items-center justify-between mb-1">
                  <p className="font-display font-semibold text-ink">{t('portal.attendingPhysician')}</p>
                  <Badge status={rx.status} />
                </div>
                <p className="text-xs text-muted font-mono mb-3">{formatDate(rx.prescribedAt)}</p>
                <ul className="text-sm flex flex-col gap-1.5">
                  {rx.items.map(m => (
                    <li key={m._id} className="flex items-center justify-between border-b border-borderc last:border-0 py-1.5 gap-3 flex-wrap">
                      <span>{m.name} — {[m.dosage, m.frequency, m.duration].filter(Boolean).join(', ')}</span>
                      <span className="text-muted text-xs">{m.dispensedQuantity} / {m.quantity} dispensed{m.instructions ? ` · ${m.instructions}` : ''}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {issues.length > 0 && (
            <section>
              <h3 className="font-display text-base font-semibold text-ink mb-3">Medicines Issued</h3>
              <div className="flex flex-col gap-3">
                {issues.map(issue => (
                  <div key={issue._id} className="bg-surface border border-borderc rounded-xl p-4 shadow-card">
                    <p className="text-xs text-muted font-mono mb-1.5">{formatDateTime(issue.issuedAt)}</p>
                    <ul className="text-sm flex flex-col gap-1">
                      {issue.items.map((it, i) => (
                        <li key={i}>{it.name} × {it.issuedQuantity}{it.unit ? ` ${it.unit}` : ''}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </Layout>
  )
}
