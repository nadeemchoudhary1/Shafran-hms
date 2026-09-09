import React, { useCallback, useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import EmptyState from '../../components/EmptyState.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import RefreshButton from '../../components/RefreshButton.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { todayISO, formatDate } from '../../utils/dates.js'

// Step 14B — reuses the same clinical-history data as History.jsx (no
// second follow-up model/endpoint invented). The prescribing/attending
// doctor's name isn't shown here either, for the same reason noted in
// Prescriptions.jsx — consultations return a raw doctorId with no
// populate option and the patient role lacks users.view.
export default function PatientFollowUps() {
  const { t } = useTranslation()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [followUps, setFollowUps] = useState([])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const profile = await patientService.getMyProfile()
      if (!profile) { setFollowUps([]); return }
      const history = await patientService.getPatientClinicalHistory(profile._id)
      const consultations = history
        .flatMap(h => h.consultations)
        .filter(c => c.followUpDate)
        .sort((a, b) => String(a.followUpDate).localeCompare(String(b.followUpDate)))
      setFollowUps(consultations)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) return <Layout title={t('nav.followUps')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('nav.followUps')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </Layout>
    )
  }

  const today = todayISO()

  return (
    <Layout title={t('nav.followUps')}>
      <div className="flex justify-end mb-4"><RefreshButton onRefresh={load} /></div>
      {followUps.length === 0 ? (
        <EmptyState title={t('portal.noFollowUps')} />
      ) : (
        <div className="flex flex-col gap-3">
          {followUps.map(c => {
            const isUpcoming = String(c.followUpDate) >= today
            return (
              <div key={c._id} className="bg-surface border border-borderc rounded-xl p-4 shadow-card flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <p className="font-medium text-ink text-sm">{formatDate(c.followUpDate)}</p>
                  <p className="text-xs text-muted mt-0.5">{c.diagnoses?.map(d => d.name).join(', ') || c.treatmentPlan || c.followUpInstructions || '—'}</p>
                </div>
                <Badge tone={isUpcoming ? 'brand' : 'neutral'}>{isUpcoming ? t('portal.upcoming') : t('portal.past')}</Badge>
              </div>
            )
          })}
        </div>
      )}
    </Layout>
  )
}
