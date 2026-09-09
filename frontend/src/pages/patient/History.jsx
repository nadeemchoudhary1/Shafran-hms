import React, { useCallback, useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import StatCard from '../../components/StatCard.jsx'
import Badge from '../../components/Badge.jsx'
import VisitList from '../../components/VisitList.jsx'
import Modal from '../../components/Modal.jsx'
import { Button } from '../../components/FormField.jsx'
import RefreshButton from '../../components/RefreshButton.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import * as patientService from '../../api/patientService.js'
import * as labService from '../../api/labService.js'
import * as prescriptionService from '../../api/prescriptionService.js'
import { getErrorMessage } from '../../api/errors.js'
import { todayISO, formatDate, formatDateTime } from '../../utils/dates.js'

// Step 14B — real backend data only. Built independently of
// utils/visits.js and components/VisitDetailModal.jsx (both hard-wired
// to the mock store's useActions()/buildVisitStages, shared with the
// Admin/Doctor mock views which stay untouched this step) — VisitList is
// reused as-is since its prop contract (id/visitNumber/date/isCurrent/
// type/department/treatmentResponse/status) is satisfied by real data
// without any adapter. "Medicines Issued" from the old mock summary is
// dropped: the patient role has no permission to view MedicineIssue
// records (only pharmacy.prescriptions.view), so that count cannot be
// obtained truthfully — see the Step 14B report's remaining-dependencies
// list.
export default function PatientHistory() {
  const { t } = useTranslation()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [history, setHistory] = useState([])
  const [labTestCount, setLabTestCount] = useState(0)
  const [prescriptionCount, setPrescriptionCount] = useState(0)
  const [openVisit, setOpenVisit] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const profile = await patientService.getMyProfile()
      if (!profile) { setHistory([]); return }
      const [historyResult, labResult, presResult] = await Promise.allSettled([
        patientService.getPatientClinicalHistory(profile._id),
        labService.listMyLabOrders(),
        prescriptionService.listMyPrescriptions(),
      ])
      if (historyResult.status === 'fulfilled') setHistory(historyResult.value)
      if (labResult.status === 'fulfilled') setLabTestCount((labResult.value.items || []).reduce((sum, o) => sum + (o.tests?.length || 0), 0))
      if (presResult.status === 'fulfilled') setPrescriptionCount((presResult.value.items || []).length)
      const failed = [historyResult, labResult, presResult].find(r => r.status === 'rejected')
      if (failed) throw failed.reason
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) return <Layout title={t('pageTitles.visitHistory')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('pageTitles.visitHistory')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </Layout>
    )
  }

  const today = todayISO()
  const visits = history.map(({ visit, consultations }) => ({
    id: visit._id,
    visitNumber: visit.visitNumber,
    date: visit.checkedInAt || visit.createdAt,
    type: visit.type,
    department: visit.departmentCode || '—',
    status: visit.status,
    isCurrent: visit.status === 'Open',
    treatmentResponse: consultations.find(c => c.treatmentResponse)?.treatmentResponse || null,
    consultations,
  }))

  const firstVisit = visits[visits.length - 1] || null
  const lastVisit = visits[0] || null
  const followUpDates = history.flatMap(h => h.consultations.map(c => c.followUpDate)).filter(Boolean)
  const nextFollowUp = followUpDates.filter(d => d >= today).sort()[0] || null
  const activeTreatment = visits.some(v => v.status === 'Open')
  const latestTreatmentResponse = visits.find(v => v.treatmentResponse)?.treatmentResponse || null

  return (
    <Layout title={t('pageTitles.visitHistory')}>
      <div className="flex flex-col gap-5">
        <div className="flex justify-end"><RefreshButton onRefresh={load} /></div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          <StatCard label="Total Visits" value={visits.length} />
          <StatCard label="First Visit" value={firstVisit ? formatDate(firstVisit.date) : '—'} />
          <StatCard label="Last Visit" value={lastVisit ? formatDate(lastVisit.date) : '—'} />
          <StatCard label="Next Follow-up" value={nextFollowUp ? formatDate(nextFollowUp) : 'None scheduled'} />
          <StatCard label="Active Treatment" value={activeTreatment ? 'Yes' : 'No'} tone={activeTreatment ? 'success' : 'ink'} />
          <StatCard label="Total Lab Tests" value={labTestCount} />
          <StatCard label="Total Prescriptions" value={prescriptionCount} />
          <div className="bg-surface border border-borderc rounded-xl p-4 shadow-card flex flex-col gap-1.5 min-w-0">
            <span className="text-xs font-medium text-muted uppercase tracking-wide">Treatment Progress</span>
            {latestTreatmentResponse ? <Badge status={latestTreatmentResponse} /> : <span className="text-sm text-muted">Not yet assessed</span>}
          </div>
        </div>
        <section>
          <h3 className="font-display text-base font-semibold text-ink mb-3">My Visits</h3>
          <VisitList visits={visits} onOpen={setOpenVisit} emptyTitle={t('portal.noVisits')} />
        </section>
      </div>

      <Modal open={!!openVisit} onClose={() => setOpenVisit(null)} title={openVisit ? `Visit #${openVisit.visitNumber} — ${formatDate(openVisit.date)}` : ''} wide>
        {openVisit && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge status={openVisit.status} />
              {openVisit.treatmentResponse && <Badge status={openVisit.treatmentResponse} />}
              <span className="text-xs text-muted">{openVisit.type} · {openVisit.department}</span>
            </div>
            {openVisit.consultations.length === 0 ? (
              <p className="text-sm text-muted">No consultation recorded for this visit yet.</p>
            ) : (
              openVisit.consultations.map(c => (
                <div key={c._id} className="border border-borderc rounded-lg p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <p className="text-sm font-medium text-ink">{t('portal.consultation')}</p>
                    <Badge status={c.status} />
                  </div>
                  <p className="text-xs text-muted font-mono">{formatDateTime(c.consultedAt)}</p>
                  <p className="text-sm"><span className="font-medium">Chief Complaint:</span> {c.chiefComplaint || '—'}</p>
                  {c.diagnoses?.length > 0 && (
                    <p className="text-sm"><span className="font-medium">{t('portal.diagnosis')}:</span> {c.diagnoses.map(d => d.name).join(', ')}</p>
                  )}
                  {c.treatmentPlan && <p className="text-sm"><span className="font-medium">{t('portal.treatmentPlan')}:</span> {c.treatmentPlan}</p>}
                  {c.followUpDate && <p className="text-sm"><span className="font-medium">{t('portal.followUp')}:</span> {formatDate(c.followUpDate)}</p>}
                </div>
              ))
            )}
          </div>
        )}
      </Modal>
    </Layout>
  )
}
