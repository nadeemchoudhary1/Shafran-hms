import React, { useState, useEffect } from 'react'
import Modal from '../Modal.jsx'
import { Button } from '../FormField.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { useToast } from '../Toast.jsx'
import * as consultationService from '../../api/consultationService.js'
import { getErrorMessage } from '../../api/errors.js'
import PrintablePatientReport from './PrintablePatientReport.jsx'

const ALL_SECTION_KEYS = [
  'patientInfo',
  'visitInfo',
  'medicalHistory',
  'chiefComplaint',
  'findings',
  'diagnosis',
  'prescription',
  'labResults',
  'radiology',
  'treatmentPlan',
  'followUp',
  'doctorInfo',
  'doctorNotes',
]

const DEFAULT_SHARED_SECTIONS = [
  'patientInfo',
  'visitInfo',
  'chiefComplaint',
  'diagnosis',
  'prescription',
  'treatmentPlan',
  'followUp',
  'doctorInfo',
]

export default function PatientReportConfigModal({ open, onClose, consultationId, existingConfig, onSaved }) {
  const { t } = useTranslation()
  const { push } = useToast()

  const [sharedSections, setSharedSections] = useState(DEFAULT_SHARED_SECTIONS)
  const [saving, setSaving] = useState(false)
  const [loadingReport, setLoadingReport] = useState(false)
  const [reportData, setReportData] = useState(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [printableData, setPrintableData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    setReportData(null)
    if (existingConfig && Array.isArray(existingConfig.sharedSections)) {
      setSharedSections(existingConfig.sharedSections)
    } else {
      setSharedSections(DEFAULT_SHARED_SECTIONS)
    }
  }, [open, existingConfig])

  function handleToggleSection(key) {
    setSharedSections((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    )
  }

  async function handleSave(e) {
    e?.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const updated = await consultationService.updatePatientReportConfig(consultationId, { sharedSections })
      push(t('patientReport.configSaved'), 'success')
      onSaved?.(updated)
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
      push(getErrorMessage(err) || t('patientReport.saveFailed'), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handlePreview() {
    setLoadingReport(true)
    setError(null)
    try {
      const data = await consultationService.getPatientConsultationReport(consultationId)
      setReportData(data)
      setPreviewOpen(true)
    } catch (err) {
      setError(getErrorMessage(err))
      push(getErrorMessage(err) || t('patientReport.saveFailed'), 'error')
    } finally {
      setLoadingReport(false)
    }
  }

  async function handlePrint() {
    setLoadingReport(true)
    setError(null)
    try {
      const data = await consultationService.getPatientConsultationReport(consultationId)
      setPrintableData(data)
      setTimeout(() => {
        window.print()
      }, 200)
    } catch (err) {
      setError(getErrorMessage(err))
      push(getErrorMessage(err) || t('patientReport.saveFailed'), 'error')
    } finally {
      setLoadingReport(false)
    }
  }

  if (!open) return null

  return (
    <>
      <Modal open={open} onClose={onClose} title={t('patientReport.configureReport')} wide>
        {error && <p className="text-sm text-danger mb-3">{error}</p>}

        <div className="bg-brand-tint/40 border border-brand/20 rounded-xl p-3.5 mb-4 text-xs text-brand-dark flex items-start gap-2">
          <span>ℹ️</span>
          <div>
            <p className="font-semibold">{t('patientReport.chooseSections')}</p>
            <p className="mt-0.5">{t('patientReport.helperMessage')}</p>
          </div>
        </div>

        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-96 overflow-y-auto p-1 border border-borderc rounded-xl bg-surface/50">
            {ALL_SECTION_KEYS.map((key) => {
              const isChecked = sharedSections.includes(key)
              const isDoctorNotes = key === 'doctorNotes'

              return (
                <label
                  key={key}
                  className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    isChecked
                      ? isDoctorNotes
                        ? 'border-amber-400 bg-amber-50/60'
                        : 'border-brand/40 bg-brand-tint/30'
                      : 'border-borderc bg-surface hover:bg-base'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => handleToggleSection(key)}
                    className="mt-0.5 rounded border-gray-300 text-brand focus:ring-brand"
                  />
                  <div className="text-xs">
                    <span className="font-medium text-ink block">
                      {t(`patientReport.section_${key}`)}
                    </span>
                    {isDoctorNotes && (
                      <span className="text-[11px] text-amber-800 font-normal block mt-1">
                        ⚠️ {t('patientReport.doctorNotesWarning')}
                      </span>
                    )}
                  </div>
                </label>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-borderc">
            <div className="flex gap-2">
              <Button type="button" variant="secondary" disabled={loadingReport || saving} onClick={handlePreview}>
                👁️ {t('patientReport.previewReport')}
              </Button>
              <Button type="button" variant="secondary" disabled={loadingReport || saving} onClick={handlePrint}>
                🖨️ {t('patientReport.printReport')}
              </Button>
            </div>

            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={saving}>
                {t('patientReport.saveConfig')}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Report Preview Modal */}
      {previewOpen && reportData && (
        <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title={t('patientReport.previewReport')} wide>
          <div className="flex justify-between items-center mb-3 no-print">
            <p className="text-xs text-muted">{t('patientReport.helperMessage')}</p>
            <Button
              type="button"
              onClick={() => {
                setPrintableData(reportData)
                setTimeout(() => window.print(), 200)
              }}
            >
              🖨️ {t('patientReport.printReport')}
            </Button>
          </div>
          <div className="border border-borderc rounded-xl p-4 bg-white max-h-[70vh] overflow-y-auto shadow-inner text-black">
            <ReportPreviewRenderer report={reportData} t={t} />
          </div>
        </Modal>
      )}

      {/* Hidden printable report target for window.print() */}
      {printableData && <PrintablePatientReport report={printableData} />}
    </>
  )
}

function ReportPreviewRenderer({ report, t }) {
  if (!report || !report.sections) return null
  const { sections, sharedSections = [] } = report
  const hasSection = (key) => sharedSections.includes(key) && sections[key] !== undefined

  return (
    <div className="flex flex-col gap-4 text-xs font-sans text-black">
      <div className="border-b-2 border-black pb-3 flex justify-between items-center">
        <div>
          <h2 className="text-base font-bold uppercase">{t('patientReport.hospitalName')}</h2>
          <p className="text-gray-600 text-[11px]">{t('patientReport.hospitalAddress')}</p>
        </div>
        <div className="text-right">
          <h3 className="font-bold text-sm text-gray-900 uppercase">{t('patientReport.title')}</h3>
          <p className="text-xs text-gray-600">{formatDate(report.consultedAt)}</p>
        </div>
      </div>

      {hasSection('patientInfo') && (
        <div className="border border-gray-300 rounded p-3 bg-gray-50/50">
          <h4 className="font-bold text-xs uppercase text-gray-800 mb-1">{t('patientReport.section_patientInfo')}</h4>
          <p><span className="font-semibold">{t('patientReport.patientName')}:</span> {sections.patientInfo.name}</p>
          <p><span className="font-semibold">{t('patientReport.mrn')}:</span> {sections.patientInfo.mrn}</p>
          <p><span className="font-semibold">{t('patientReport.ageGender')}:</span> {sections.patientInfo.age ?? '—'} / {sections.patientInfo.gender}</p>
        </div>
      )}

      {hasSection('visitInfo') && (
        <div className="border border-gray-300 rounded p-3 bg-gray-50/50">
          <h4 className="font-bold text-xs uppercase text-gray-800 mb-1">{t('patientReport.section_visitInfo')}</h4>
          <p><span className="font-semibold">{t('patientReport.visitNumber')}:</span> {sections.visitInfo.visitNumber}</p>
          <p><span className="font-semibold">{t('patientReport.department')}:</span> {sections.visitInfo.departmentCode}</p>
        </div>
      )}

      {hasSection('medicalHistory') && (
        <div className="border border-gray-300 rounded p-3">
          <h4 className="font-bold text-xs uppercase text-gray-800 mb-1">{t('patientReport.section_medicalHistory')}</h4>
          <p>{sections.medicalHistory.history || t('patientReport.noData')}</p>
        </div>
      )}

      {hasSection('chiefComplaint') && (
        <div className="border border-gray-300 rounded p-3">
          <h4 className="font-bold text-xs uppercase text-gray-800 mb-1">{t('patientReport.section_chiefComplaint')}</h4>
          <p><span className="font-semibold">{t('patientReport.complaint')}:</span> {sections.chiefComplaint.chiefComplaint}</p>
          {sections.chiefComplaint.symptoms && <p><span className="font-semibold">{t('patientReport.symptoms')}:</span> {sections.chiefComplaint.symptoms}</p>}
        </div>
      )}

      {hasSection('findings') && (
        <div className="border border-gray-300 rounded p-3">
          <h4 className="font-bold text-xs uppercase text-gray-800 mb-1">{t('patientReport.section_findings')}</h4>
          {sections.findings.examination && <p><span className="font-semibold">{t('patientReport.examination')}:</span> {sections.findings.examination}</p>}
          {sections.findings.assessment && <p><span className="font-semibold">{t('patientReport.assessment')}:</span> {sections.findings.assessment}</p>}
        </div>
      )}

      {hasSection('diagnosis') && (
        <div className="border border-gray-300 rounded p-3">
          <h4 className="font-bold text-xs uppercase text-gray-800 mb-1">{t('patientReport.section_diagnosis')}</h4>
          {sections.diagnosis.diagnoses?.map((d, i) => (
            <p key={i} className="font-medium">• {d.name} {d.code ? `(${d.code})` : ''}</p>
          ))}
          {sections.diagnosis.diagnosisNotes && <p className="mt-1">{sections.diagnosis.diagnosisNotes}</p>}
        </div>
      )}

      {hasSection('prescription') && (
        <div className="border border-gray-300 rounded p-3">
          <h4 className="font-bold text-xs uppercase text-gray-800 mb-1">{t('patientReport.section_prescription')}</h4>
          {sections.prescription.items?.map((item, i) => (
            <p key={i} className="font-medium">• {item.name} {item.dosage ? `(${item.dosage})` : ''} — {item.frequency || ''}</p>
          ))}
        </div>
      )}

      {hasSection('labResults') && (
        <div className="border border-gray-300 rounded p-3">
          <h4 className="font-bold text-xs uppercase text-gray-800 mb-1">{t('patientReport.section_labResults')}</h4>
          {sections.labResults.orders?.length > 0 ? (
            sections.labResults.orders.map((o, i) => (
              <div key={i} className="mt-1">
                <p className="font-semibold">Order #{o.orderNo}</p>
                {o.tests?.map((tst, ti) => (
                  <p key={ti} className="ml-2 text-gray-700">{tst.name}: {tst.resultValue || t('patientReport.noResultAvailable')} {tst.unit || ''}</p>
                ))}
              </div>
            ))
          ) : (
            <p className="text-gray-500 italic">{t('patientReport.noResultAvailable')}</p>
          )}
        </div>
      )}

      {hasSection('radiology') && (
        <div className="border border-gray-300 rounded p-3">
          <h4 className="font-bold text-xs uppercase text-gray-800 mb-1">{t('patientReport.section_radiology')}</h4>
          {sections.radiology.requests?.length > 0 ? (
            sections.radiology.requests.map((r, i) => (
              <div key={i} className="mt-1">
                <p className="font-semibold">{r.studyName} ({r.modality})</p>
                {r.findings && <p className="ml-2">Findings: {r.findings}</p>}
                {r.impression && <p className="ml-2">Impression: {r.impression}</p>}
              </div>
            ))
          ) : (
            <p className="text-gray-500 italic">{t('patientReport.noResultAvailable')}</p>
          )}
        </div>
      )}

      {hasSection('treatmentPlan') && (
        <div className="border border-gray-300 rounded p-3">
          <h4 className="font-bold text-xs uppercase text-gray-800 mb-1">{t('patientReport.section_treatmentPlan')}</h4>
          {sections.treatmentPlan.treatmentPlan && <p>{sections.treatmentPlan.treatmentPlan}</p>}
          {sections.treatmentPlan.advice && <p className="mt-1"><span className="font-semibold">{t('patientReport.advice')}:</span> {sections.treatmentPlan.advice}</p>}
        </div>
      )}

      {hasSection('followUp') && (
        <div className="border border-gray-300 rounded p-3">
          <h4 className="font-bold text-xs uppercase text-gray-800 mb-1">{t('patientReport.section_followUp')}</h4>
          {sections.followUp.followUpRequired ? (
            <p><span className="font-semibold">{t('patientReport.followUpDate')}:</span> {formatDate(sections.followUp.followUpDate)}</p>
          ) : (
            <p className="text-gray-500">No follow-up required.</p>
          )}
        </div>
      )}

      {hasSection('doctorNotes') && (
        <div className="border border-amber-300 rounded p-3 bg-amber-50/50">
          <h4 className="font-bold text-xs uppercase text-amber-900 mb-1">{t('patientReport.section_doctorNotes')}</h4>
          <p>{sections.doctorNotes.notes}</p>
        </div>
      )}

      {hasSection('doctorInfo') && (
        <div className="border border-gray-300 rounded p-3 bg-gray-50/50">
          <h4 className="font-bold text-xs uppercase text-gray-800 mb-1">{t('patientReport.section_doctorInfo')}</h4>
          <p className="font-bold">{sections.doctorInfo.name}</p>
          {sections.doctorInfo.designation && <p className="text-gray-600">{sections.doctorInfo.designation}</p>}
        </div>
      )}
    </div>
  )
}
