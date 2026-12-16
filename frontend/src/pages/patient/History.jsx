import React, { useCallback, useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import StatCard from '../../components/StatCard.jsx'
import Badge from '../../components/Badge.jsx'
import VisitList from '../../components/VisitList.jsx'
import Modal from '../../components/Modal.jsx'
import { Button } from '../../components/FormField.jsx'
import RefreshButton from '../../components/RefreshButton.jsx'
import PrintablePatientReport from '../../components/consultations/PrintablePatientReport.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import * as patientService from '../../api/patientService.js'
import * as labService from '../../api/labService.js'
import * as prescriptionService from '../../api/prescriptionService.js'
import { getErrorMessage } from '../../api/errors.js'
import { todayISO, formatDate, formatDateTime } from '../../utils/dates.js'

export default function PatientHistory() {
  const { t } = useTranslation()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [history, setHistory] = useState([])
  const [labTestCount, setLabTestCount] = useState(0)
  const [prescriptionCount, setPrescriptionCount] = useState(0)
  const [openVisit, setOpenVisit] = useState(null)
  const [activeTab, setActiveTab] = useState('visits')

  // Patient Report modal and print states
  const [reportModalOpen, setReportModalOpen] = useState(false)
  const [reportLoading, setReportLoading] = useState(false)
  const [reportError, setReportError] = useState(null)
  const [selectedReport, setSelectedReport] = useState(null)
  const [selectedConsultationId, setSelectedConsultationId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const profile = await patientService.getMyProfile()
      if (!profile) {
        setHistory([])
        return
      }
      const [historyResult, labResult, presResult] = await Promise.allSettled([
        patientService.getPatientClinicalHistory(profile._id),
        labService.listMyLabOrders(),
        prescriptionService.listMyPrescriptions(),
      ])
      if (historyResult.status === 'fulfilled') setHistory(historyResult.value)
      if (labResult.status === 'fulfilled') {
        setLabTestCount((labResult.value.items || []).reduce((sum, o) => sum + (o.tests?.length || 0), 0))
      }
      if (presResult.status === 'fulfilled') {
        setPrescriptionCount((presResult.value.items || []).length)
      }
      const failed = [historyResult, labResult, presResult].find((r) => r.status === 'rejected')
      if (failed) throw failed.reason
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const isReportAvailable = (c) => {
    if (!c) return false
    if (Array.isArray(c.patientReportConfig?.sharedSections) && c.patientReportConfig.sharedSections.length === 0) {
      return false
    }
    return true
  }

  const handleOpenReport = async (consultationId) => {
    setSelectedConsultationId(consultationId)
    setReportModalOpen(true)
    setReportLoading(true)
    setReportError(null)
    setSelectedReport(null)
    try {
      const report = await patientService.getPatientConsultationReport(consultationId)
      if (!report || !report.sharedSections || report.sharedSections.length === 0) {
        setReportError(t('patientReport.reportUnavailable'))
      } else {
        setSelectedReport(report)
      }
    } catch (err) {
      setReportError(getErrorMessage(err) || t('patientReport.reportUnavailable'))
    } finally {
      setReportLoading(false)
    }
  }

  const handlePrint = () => {
    window.print()
  }

  const handleCloseReport = () => {
    setReportModalOpen(false)
    setSelectedReport(null)
    setReportError(null)
  }

  if (loading) {
    return (
      <Layout title={t('pageTitles.visitHistory')}>
        <p className="text-sm text-muted">{t('common.loading')}</p>
      </Layout>
    )
  }

  if (error) {
    return (
      <Layout title={t('pageTitles.visitHistory')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>
          {t('portal.retry')}
        </Button>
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
    treatmentResponse: consultations.find((c) => c.treatmentResponse)?.treatmentResponse || null,
    doctorId: visit.doctorId,
    consultations,
  }))

  const firstVisit = visits[visits.length - 1] || null
  const lastVisit = visits[0] || null
  const followUpDates = history.flatMap((h) => h.consultations.map((c) => c.followUpDate)).filter(Boolean)
  const nextFollowUp = followUpDates.filter((d) => d >= today).sort()[0] || null
  const activeTreatment = visits.some((v) => v.status === 'Open')
  const latestTreatmentResponse = visits.find((v) => v.treatmentResponse)?.treatmentResponse || null

  const allConsultations = history.flatMap(({ visit, consultations }) =>
    (consultations || []).map((c) => ({
      ...c,
      visitId: visit._id,
      visitNumber: visit.visitNumber,
      department: visit.departmentCode || c.doctorId?.department || '—',
      visitDoctor: visit.doctorId,
    }))
  )

  return (
    <Layout title={t('pageTitles.visitHistory')}>
      <div className="flex flex-col gap-5">
        <div className="flex justify-end">
          <RefreshButton onRefresh={load} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          <StatCard label="Total Visits" value={visits.length} />
          <StatCard label="First Visit" value={firstVisit ? formatDate(firstVisit.date) : '—'} />
          <StatCard label="Last Visit" value={lastVisit ? formatDate(lastVisit.date) : '—'} />
          <StatCard label="Next Follow-up" value={nextFollowUp ? formatDate(nextFollowUp) : 'None scheduled'} />
          <StatCard
            label="Active Treatment"
            value={activeTreatment ? 'Yes' : 'No'}
            tone={activeTreatment ? 'success' : 'ink'}
          />
          <StatCard label="Total Lab Tests" value={labTestCount} />
          <StatCard label="Total Prescriptions" value={prescriptionCount} />
          <div className="bg-surface border border-borderc rounded-xl p-4 shadow-card flex flex-col gap-1.5 min-w-0">
            <span className="text-xs font-medium text-muted uppercase tracking-wide">Treatment Progress</span>
            {latestTreatmentResponse ? (
              <Badge status={latestTreatmentResponse} />
            ) : (
              <span className="text-sm text-muted">Not yet assessed</span>
            )}
          </div>
        </div>

        <section>
          <div className="flex items-center gap-2 border-b border-borderc mb-4">
            <button
              type="button"
              onClick={() => setActiveTab('visits')}
              className={`px-4 py-2 font-medium text-sm border-b-2 transition-colors ${
                activeTab === 'visits'
                  ? 'border-brand text-brand'
                  : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {t('portal.myVisits') || 'My Visits'}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('consultations')}
              className={`px-4 py-2 font-medium text-sm border-b-2 transition-colors ${
                activeTab === 'consultations'
                  ? 'border-brand text-brand'
                  : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {t('patientReport.consultationHistory')}
            </button>
          </div>

          {activeTab === 'visits' ? (
            <VisitList visits={visits} onOpen={setOpenVisit} emptyTitle={t('portal.noVisits')} />
          ) : (
            <div>
              {allConsultations.length === 0 ? (
                <div className="bg-surface border border-borderc rounded-xl p-8 text-center shadow-card">
                  <p className="text-base font-semibold text-ink">{t('patientReport.noConsultations')}</p>
                  <p className="text-sm text-muted mt-1">{t('portal.noVisits')}</p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {allConsultations.map((c) => {
                    const doctorName = c.doctorId?.name || c.visitDoctor?.name || '—'
                    const department = c.department || c.doctorId?.department || '—'
                    const reportAvailable = isReportAvailable(c)

                    return (
                      <div
                        key={c._id}
                        className="bg-surface border border-borderc rounded-xl p-4 shadow-card flex flex-col gap-3"
                      >
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm text-ink">
                              Visit #{c.visitNumber} · {t('portal.consultation')}
                            </span>
                            <Badge status={c.status} />
                          </div>
                          <div>
                            {reportAvailable ? (
                              <span className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-0.5">
                                {t('patientReport.reportAvailable')}
                              </span>
                            ) : (
                              <span className="text-xs font-medium text-muted bg-base border border-borderc rounded-full px-2.5 py-0.5">
                                {t('patientReport.reportUnavailable')}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                          <div>
                            <span className="text-muted block">{t('common.date')}:</span>
                            <span className="font-mono text-ink font-medium">{formatDateTime(c.consultedAt)}</span>
                          </div>
                          <div>
                            <span className="text-muted block">{t('patientReport.doctorName')}:</span>
                            <span className="text-ink font-medium">{doctorName}</span>
                          </div>
                          <div>
                            <span className="text-muted block">{t('patientReport.department')}:</span>
                            <span className="text-ink font-medium">{department}</span>
                          </div>
                          <div>
                            <span className="text-muted block">{t('common.status')}:</span>
                            <span className="text-ink font-medium">{c.status}</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between border-t border-borderc pt-3">
                          <div className="text-xs text-muted">
                            {c.followUpDate && (
                              <span>
                                {t('portal.followUp')}:{' '}
                                <strong className="text-ink">{formatDate(c.followUpDate)}</strong>
                              </span>
                            )}
                          </div>
                          {reportAvailable ? (
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() => handleOpenReport(c._id)}
                            >
                              📄 {t('patientReport.viewReport')}
                            </Button>
                          ) : (
                            <span className="text-xs text-muted italic">
                              {t('patientReport.reportUnavailable')}
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Visit Detail Modal */}
      <Modal
        open={!!openVisit}
        onClose={() => setOpenVisit(null)}
        title={openVisit ? `Visit #${openVisit.visitNumber} — ${formatDate(openVisit.date)}` : ''}
        wide
      >
        {openVisit && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge status={openVisit.status} />
              {openVisit.treatmentResponse && <Badge status={openVisit.treatmentResponse} />}
              <span className="text-xs text-muted">
                {openVisit.type} · {openVisit.department}
              </span>
            </div>
            {openVisit.consultations.length === 0 ? (
              <p className="text-sm text-muted">No consultation recorded for this visit yet.</p>
            ) : (
              openVisit.consultations.map((c) => {
                const doctorName = c.doctorId?.name || openVisit.doctorId?.name || '—'
                const department = openVisit.department || c.doctorId?.department || '—'
                const reportAvailable = isReportAvailable(c)

                return (
                  <div key={c._id} className="border border-borderc rounded-lg p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-ink">{t('portal.consultation')}</p>
                        <Badge status={c.status} />
                      </div>
                      <div>
                        {reportAvailable ? (
                          <span className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-0.5">
                            {t('patientReport.reportAvailable')}
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-muted bg-base border border-borderc rounded-full px-2.5 py-0.5">
                            {t('patientReport.reportUnavailable')}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                      <div>
                        <span className="text-muted block">{t('common.date')}:</span>
                        <span className="font-mono text-ink font-medium">{formatDateTime(c.consultedAt)}</span>
                      </div>
                      <div>
                        <span className="text-muted block">{t('patientReport.doctorName')}:</span>
                        <span className="text-ink font-medium">{doctorName}</span>
                      </div>
                      <div>
                        <span className="text-muted block">{t('patientReport.department')}:</span>
                        <span className="text-ink font-medium">{department}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-borderc pt-3 mt-1">
                      <div className="text-xs text-muted">
                        {c.followUpDate && (
                          <span>
                            {t('portal.followUp')}:{' '}
                            <strong className="text-ink">{formatDate(c.followUpDate)}</strong>
                          </span>
                        )}
                      </div>
                      {reportAvailable ? (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => handleOpenReport(c._id)}
                        >
                          📄 {t('patientReport.viewReport')}
                        </Button>
                      ) : (
                        <span className="text-xs text-muted italic">
                          {t('patientReport.reportUnavailable')}
                        </span>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        )}
      </Modal>

      {/* Patient Report Preview Modal */}
      <Modal open={reportModalOpen} onClose={handleCloseReport} title={t('patientReport.title')} wide>
        {reportLoading && (
          <div className="p-8 text-center text-sm text-muted">
            <p>{t('patientReport.loadingReport')}</p>
          </div>
        )}

        {reportError && (
          <div className="p-6 text-center">
            <p className="text-sm text-danger mb-4">{reportError}</p>
            <div className="flex justify-center gap-2">
              {selectedConsultationId && (
                <Button variant="secondary" onClick={() => handleOpenReport(selectedConsultationId)}>
                  {t('portal.retry')}
                </Button>
              )}
              <Button variant="secondary" onClick={handleCloseReport}>
                {t('common.close')}
              </Button>
            </div>
          </div>
        )}

        {!reportLoading && !reportError && selectedReport && (
          <div className="flex flex-col gap-4">
            <div className="flex justify-between items-center no-print border-b border-borderc pb-3">
              <span className="text-xs text-muted">
                {t('patientReport.reportDate')}: {formatDate(selectedReport.consultedAt)}
              </span>
              <div className="flex gap-2">
                <Button type="button" onClick={handlePrint}>
                  🖨️ {t('patientReport.printReport')}
                </Button>
                <Button type="button" variant="secondary" onClick={handleCloseReport}>
                  {t('common.close')}
                </Button>
              </div>
            </div>

            <div className="border border-borderc rounded-xl p-4 bg-white max-h-[70vh] overflow-y-auto shadow-inner text-black">
              <PrintablePatientReport report={selectedReport} preview={true} />
            </div>
          </div>
        )}
      </Modal>

      {/* Hidden printable target for window.print() */}
      {selectedReport && <PrintablePatientReport report={selectedReport} preview={false} />}
    </Layout>
  )
}
