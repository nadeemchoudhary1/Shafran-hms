import React from 'react'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate, formatDateTime } from '../../utils/dates.js'
import { translateGender } from '../../utils/enumLabels.js'

export default function PrintablePatientReport({ report, preview = false }) {
  const { t } = useTranslation()

  if (!report || !report.sections) return null

  const { sections, sharedSections = [] } = report

  const hasSection = (key) => sharedSections.includes(key) && sections[key] !== undefined

  const optionalKeys = [
    'medicalHistory',
    'chiefComplaint',
    'findings',
    'diagnosis',
    'prescription',
    'labResults',
    'radiology',
    'treatmentPlan',
    'followUp',
  ]
  const hasAnyOptionalSection = optionalKeys.some(hasSection)

  const containerClass = preview
    ? 'patient-report-preview bg-white text-black p-6 font-sans text-xs max-w-4xl mx-auto'
    : 'printable-patient-report hidden print:block bg-white text-black p-6 font-sans text-xs max-w-4xl mx-auto'

  return (
    <div className={containerClass}>
      {/* Hospital Header */}
      <div className="printable-report-header flex items-center justify-between border-b-2 border-black pb-4 mb-4">
        <div className="flex items-center gap-3">
          <img src="/favicon.png" alt="Shafran Logo" className="h-12 w-auto object-contain" />
          <div>
            <h1 className="text-base font-bold uppercase tracking-wide">{t('patientReport.hospitalName')}</h1>
            <p className="text-[11px] text-gray-600">{t('patientReport.hospitalAddress')}</p>
            <p className="text-[11px] text-gray-600">{t('patientReport.hospitalContact')}</p>
          </div>
        </div>
        <div className="text-right">
          <h2 className="text-sm font-bold text-gray-900 tracking-wider uppercase">{t('patientReport.title')}</h2>
          <p className="text-xs text-gray-600">{t('patientReport.reportDate')}: {formatDate(report.consultedAt)}</p>
        </div>
      </div>

      {/* Render Approved Sections */}

      {/* Patient Information */}
      {hasSection('patientInfo') && (
        <div className="border border-gray-300 rounded p-3 mb-4 bg-gray-50/50">
          <h3 className="font-bold text-xs uppercase tracking-wider text-gray-800 mb-2 pb-1 border-b border-gray-200">
            {t('patientReport.section_patientInfo')}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            <div>
              <span className="text-gray-500">{t('patientReport.patientName')}: </span>
              <span className="font-bold text-gray-900">{sections.patientInfo.name}</span>
            </div>
            <div>
              <span className="text-gray-500">{t('patientReport.mrn')}: </span>
              <span className="font-mono font-semibold">{sections.patientInfo.mrn}</span>
            </div>
            <div>
              <span className="text-gray-500">{t('patientReport.ageGender')}: </span>
              <span>{sections.patientInfo.age ?? '—'} / {translateGender(t, sections.patientInfo.gender)}</span>
            </div>
            {sections.patientInfo.bloodGroup && (
              <div>
                <span className="text-gray-500">{t('patientReport.bloodGroup')}: </span>
                <span className="font-semibold">{sections.patientInfo.bloodGroup}</span>
              </div>
            )}
            {sections.patientInfo.phone && (
              <div>
                <span className="text-gray-500">{t('patientReport.phone')}: </span>
                <span className="font-mono">{sections.patientInfo.phone}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Visit Information */}
      {hasSection('visitInfo') && (
        <div className="border border-gray-300 rounded p-3 mb-4 bg-gray-50/50">
          <h3 className="font-bold text-xs uppercase tracking-wider text-gray-800 mb-2 pb-1 border-b border-gray-200">
            {t('patientReport.section_visitInfo')}
          </h3>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div>
              <span className="text-gray-500">{t('patientReport.visitNumber')}: </span>
              <span className="font-mono font-semibold">{sections.visitInfo.visitNumber}</span>
            </div>
            <div>
              <span className="text-gray-500">{t('patientReport.department')}: </span>
              <span>{sections.visitInfo.departmentCode || '—'}</span>
            </div>
            <div>
              <span className="text-gray-500">{t('common.date')}: </span>
              <span>{formatDateTime(sections.visitInfo.consultedAt)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Medical History */}
      {hasSection('medicalHistory') && (
        <div className="border border-gray-300 rounded p-3 mb-4">
          <h3 className="font-bold text-xs uppercase tracking-wider text-gray-800 mb-1">
            {t('patientReport.section_medicalHistory')}
          </h3>
          <p className="text-xs text-gray-800 whitespace-pre-line">{sections.medicalHistory.history || t('patientReport.noData')}</p>
        </div>
      )}

      {/* Chief Complaint */}
      {hasSection('chiefComplaint') && (
        <div className="border border-gray-300 rounded p-3 mb-4">
          <h3 className="font-bold text-xs uppercase tracking-wider text-gray-800 mb-1">
            {t('patientReport.section_chiefComplaint')}
          </h3>
          <p className="text-xs text-gray-800"><span className="font-semibold">{t('patientReport.complaint')}:</span> {sections.chiefComplaint.chiefComplaint || '—'}</p>
          {sections.chiefComplaint.symptoms && (
            <p className="text-xs text-gray-700 mt-1"><span className="font-semibold">{t('patientReport.symptoms')}:</span> {sections.chiefComplaint.symptoms}</p>
          )}
        </div>
      )}

      {/* Findings */}
      {hasSection('findings') && (
        <div className="border border-gray-300 rounded p-3 mb-4">
          <h3 className="font-bold text-xs uppercase tracking-wider text-gray-800 mb-1">
            {t('patientReport.section_findings')}
          </h3>
          {sections.findings.examination && <p className="text-xs text-gray-800"><span className="font-semibold">{t('patientReport.examination')}:</span> {sections.findings.examination}</p>}
          {sections.findings.assessment && <p className="text-xs text-gray-800 mt-1"><span className="font-semibold">{t('patientReport.assessment')}:</span> {sections.findings.assessment}</p>}
          {!sections.findings.examination && !sections.findings.assessment && <p className="text-xs text-gray-500 italic">{t('patientReport.noData')}</p>}
        </div>
      )}

      {/* Diagnosis */}
      {hasSection('diagnosis') && (
        <div className="border border-gray-300 rounded p-3 mb-4">
          <h3 className="font-bold text-xs uppercase tracking-wider text-gray-800 mb-1">
            {t('patientReport.section_diagnosis')}
          </h3>
          {sections.diagnosis.diagnoses?.length > 0 ? (
            <ul className="list-disc list-inside text-xs text-gray-800">
              {sections.diagnosis.diagnoses.map((d, i) => (
                <li key={i}>
                  <span className="font-semibold">{d.name}</span> {d.code ? `(${d.code})` : ''} — <span className="italic text-gray-600">{d.type}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {sections.diagnosis.diagnosisNotes && (
            <p className="text-xs text-gray-800 mt-1">{sections.diagnosis.diagnosisNotes}</p>
          )}
          {!sections.diagnosis.diagnoses?.length && !sections.diagnosis.diagnosisNotes && (
            <p className="text-xs text-gray-500 italic">{t('patientReport.noData')}</p>
          )}
        </div>
      )}

      {/* Prescription */}
      {hasSection('prescription') && (
        <div className="border border-gray-300 rounded p-3 mb-4">
          <h3 className="font-bold text-xs uppercase tracking-wider text-gray-800 mb-2">
            {t('patientReport.section_prescription')}
          </h3>
          {sections.prescription.items?.length > 0 ? (
            <table className="w-full text-left border-collapse border border-gray-300 mb-2 text-xs">
              <thead>
                <tr className="bg-gray-100 border-b border-gray-300 font-semibold">
                  <th className="py-1 px-2">{t('patientReport.medicineName')}</th>
                  <th className="py-1 px-2">{t('patientReport.dosage')}</th>
                  <th className="py-1 px-2">{t('patientReport.frequency')}</th>
                  <th className="py-1 px-2">{t('patientReport.duration')}</th>
                  <th className="py-1 px-2">{t('patientReport.instructions')}</th>
                </tr>
              </thead>
              <tbody>
                {sections.prescription.items.map((item, idx) => (
                  <tr key={idx} className="border-b border-gray-200">
                    <td className="py-1 px-2 font-medium">{item.name} {item.strength ? `(${item.strength})` : ''}</td>
                    <td className="py-1 px-2">{item.dosage || '—'}</td>
                    <td className="py-1 px-2">{item.frequency || '—'}</td>
                    <td className="py-1 px-2">{item.duration || '—'}</td>
                    <td className="py-1 px-2">{item.instructions || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-xs text-gray-500 italic">{t('patientReport.noData')}</p>
          )}
          {sections.prescription.instructions && (
            <p className="text-xs text-gray-700"><span className="font-semibold">{t('patientReport.instructions')}:</span> {sections.prescription.instructions}</p>
          )}
        </div>
      )}

      {/* Lab Results */}
      {hasSection('labResults') && (
        <div className="border border-gray-300 rounded p-3 mb-4">
          <h3 className="font-bold text-xs uppercase tracking-wider text-gray-800 mb-2">
            {t('patientReport.section_labResults')}
          </h3>
          {sections.labResults.orders?.length > 0 ? (
            <div className="flex flex-col gap-2">
              {sections.labResults.orders.map((o, idx) => (
                <div key={idx} className="border border-gray-200 rounded p-2 bg-gray-50/30">
                  <div className="flex justify-between font-semibold text-xs text-gray-700 mb-1">
                    <span>Order #{o.orderNo}</span>
                    <span>{formatDate(o.orderedAt)}</span>
                  </div>
                  {o.tests?.length > 0 ? (
                    <table className="w-full text-left border-collapse border border-gray-200 text-xs">
                      <thead>
                        <tr className="bg-gray-100 text-[10px] text-gray-600 uppercase">
                          <th className="py-1 px-2">{t('patientReport.labTest')}</th>
                          <th className="py-1 px-2">{t('patientReport.result')}</th>
                          <th className="py-1 px-2">{t('patientReport.unit')}</th>
                          <th className="py-1 px-2">{t('patientReport.referenceRange')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {o.tests.map((tst, tidx) => (
                          <tr key={tidx} className="border-b border-gray-100">
                            <td className="py-1 px-2 font-medium">{tst.name}</td>
                            <td className="py-1 px-2 font-mono font-semibold">{tst.resultValue || t('patientReport.noResultAvailable')}</td>
                            <td className="py-1 px-2">{tst.unit || '—'}</td>
                            <td className="py-1 px-2 text-gray-600">{tst.referenceRange || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="text-xs text-gray-500 italic">{t('patientReport.noResultAvailable')}</p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-gray-500 italic">{t('patientReport.noResultAvailable')}</p>
          )}
        </div>
      )}

      {/* Radiology */}
      {hasSection('radiology') && (
        <div className="border border-gray-300 rounded p-3 mb-4">
          <h3 className="font-bold text-xs uppercase tracking-wider text-gray-800 mb-2">
            {t('patientReport.section_radiology')}
          </h3>
          {sections.radiology.requests?.length > 0 ? (
            <div className="flex flex-col gap-2">
              {sections.radiology.requests.map((r, idx) => (
                <div key={idx} className="border border-gray-200 rounded p-2 bg-gray-50/30">
                  <div className="flex justify-between font-semibold text-xs text-gray-800">
                    <span>{r.studyName} ({r.modality})</span>
                    <span className="text-gray-500">{formatDate(r.requestedAt)}</span>
                  </div>
                  {r.findings && <p className="text-xs text-gray-800 mt-1"><span className="font-semibold">Findings:</span> {r.findings}</p>}
                  {r.impression && <p className="text-xs text-gray-800 mt-0.5"><span className="font-semibold">{t('patientReport.impression')}:</span> {r.impression}</p>}
                  {!r.findings && !r.impression && <p className="text-xs text-gray-500 italic mt-1">{t('patientReport.noResultAvailable')}</p>}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-gray-500 italic">{t('patientReport.noResultAvailable')}</p>
          )}
        </div>
      )}

      {/* Treatment Plan */}
      {hasSection('treatmentPlan') && (
        <div className="border border-gray-300 rounded p-3 mb-4">
          <h3 className="font-bold text-xs uppercase tracking-wider text-gray-800 mb-1">
            {t('patientReport.section_treatmentPlan')}
          </h3>
          {sections.treatmentPlan.treatmentPlan && <p className="text-xs text-gray-800"><span className="font-semibold">{t('patientReport.plan')}:</span> {sections.treatmentPlan.treatmentPlan}</p>}
          {sections.treatmentPlan.advice && <p className="text-xs text-gray-800 mt-1"><span className="font-semibold">{t('patientReport.advice')}:</span> {sections.treatmentPlan.advice}</p>}
          {!sections.treatmentPlan.treatmentPlan && !sections.treatmentPlan.advice && <p className="text-xs text-gray-500 italic">{t('patientReport.noData')}</p>}
        </div>
      )}

      {/* Follow Up */}
      {hasSection('followUp') && (
        <div className="border border-gray-300 rounded p-3 mb-4">
          <h3 className="font-bold text-xs uppercase tracking-wider text-gray-800 mb-1">
            {t('patientReport.section_followUp')}
          </h3>
          {sections.followUp.followUpRequired ? (
            <div>
              {sections.followUp.followUpDate && <p className="text-xs text-gray-800"><span className="font-semibold">{t('patientReport.followUpDate')}:</span> {formatDate(sections.followUp.followUpDate)}</p>}
              {sections.followUp.followUpInstructions && <p className="text-xs text-gray-700 mt-1">{sections.followUp.followUpInstructions}</p>}
            </div>
          ) : (
            <p className="text-xs text-gray-600">No follow-up required.</p>
          )}
        </div>
      )}

      {/* Doctor Analysis / Internal Notes (ONLY if backend included it) */}
      {hasSection('doctorNotes') && (
        <div className="border border-amber-300 rounded p-3 mb-4 bg-amber-50/40">
          <h3 className="font-bold text-xs uppercase tracking-wider text-amber-900 mb-1">
            {t('patientReport.section_doctorNotes')}
          </h3>
          <p className="text-xs text-gray-800 whitespace-pre-line">{sections.doctorNotes.notes || t('patientReport.noData')}</p>
        </div>
      )}

      {/* Notice if no optional clinical sections were shared */}
      {!hasAnyOptionalSection && (
        <div className="border border-dashed border-gray-300 rounded p-4 text-center text-gray-500 italic mb-4">
          {t('patientReport.noOptionalSections')}
        </div>
      )}

      {/* Doctor Information */}
      {hasSection('doctorInfo') && (
        <div className="border border-gray-300 rounded p-3 mb-4 bg-gray-50/50">
          <h3 className="font-bold text-xs uppercase tracking-wider text-gray-800 mb-1">
            {t('patientReport.section_doctorInfo')}
          </h3>
          <p className="text-xs font-bold text-gray-900">{sections.doctorInfo.name}</p>
          {sections.doctorInfo.designation && <p className="text-xs text-gray-600">{sections.doctorInfo.designation}</p>}
          {sections.doctorInfo.department && <p className="text-xs text-gray-600">{sections.doctorInfo.department}</p>}
        </div>
      )}

      {/* Signatures & Footer Notice */}
      <div className="pt-6 border-t border-gray-400 mt-6 grid grid-cols-2 gap-8 printable-report-footer">
        <div className="text-center pt-6">
          <div className="border-t border-dashed border-gray-500 pt-1 text-gray-700 font-medium text-xs">Doctor Signature &amp; Stamp</div>
        </div>
        <div className="text-center pt-6">
          <div className="border-t border-dashed border-gray-500 pt-1 text-gray-700 font-medium text-xs">Hospital Official Stamp</div>
        </div>
      </div>
      <div className="text-center text-[10px] text-gray-500 mt-6 pt-2 border-t border-gray-200">
        {t('patientReport.computerGeneratedNotice')}
      </div>
    </div>
  )
}
