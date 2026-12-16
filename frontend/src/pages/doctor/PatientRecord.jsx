import React, { useCallback, useEffect, useState } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import VisitList from '../../components/VisitList.jsx'
import Modal from '../../components/Modal.jsx'
import ConsultationModal from '../../components/ConsultationModal.jsx'
import LabOrderModal from '../../components/LabOrderModal.jsx'
import PrescriptionModal from '../../components/PrescriptionModal.jsx'
import RadiologyRequestModal from '../../components/RadiologyRequestModal.jsx'
import PatientReportConfigModal from '../../components/consultations/PatientReportConfigModal.jsx'
import { Button } from '../../components/FormField.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { translateGender } from '../../utils/enumLabels.js'
import * as patientService from '../../api/patientService.js'
import * as appointmentService from '../../api/appointmentService.js'
import * as labService from '../../api/labService.js'
import * as radiologyService from '../../api/radiologyService.js'
import * as prescriptionService from '../../api/prescriptionService.js'
import * as ipdService from '../../api/ipdService.js'
import { getErrorMessage } from '../../api/errors.js'
import { formatDate, formatDateTime } from '../../utils/dates.js'

// Step 14C/14D/14E — real backend data only. `patient` is resolved via
// patientService.getPatient(id) (the doctor-role projection — full
// clinical fields, no admin/registration metadata), never via
// state.patients/a mock id. The visit/consultation this page can act on
// is strictly the one linked to the appointment it was opened from
// (`appointment.visitId`, set server-side the moment reception checks
// the patient in) — never a client-guessed/first-available visit.
// Lab Order / Radiology Request / Prescription creation and the
// doctor's own review of lab/radiology results are all real
// (auto-scoped to `doctorId: actor.id` server-side).
export default function DoctorPatientRecord() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const appointmentId = searchParams.get('appointmentId') || undefined
  const navigate = useNavigate()
  const { t } = useTranslation()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [patient, setPatient] = useState(null)
  const [appointment, setAppointment] = useState(null)
  const [history, setHistory] = useState([])
  const [labOrders, setLabOrders] = useState([])
  const [radiologyRequests, setRadiologyRequests] = useState([])
  const [radiologyReportById, setRadiologyReportById] = useState({})
  const [prescriptions, setPrescriptions] = useState([])
  const [activeAdmission, setActiveAdmission] = useState(null)

  const [consultOpen, setConsultOpen] = useState(false)
  const [labOpen, setLabOpen] = useState(false)
  const [rxOpen, setRxOpen] = useState(false)
  const [radOpen, setRadOpen] = useState(false)
  const [reportConfigOpen, setReportConfigOpen] = useState(false)
  const [openVisit, setOpenVisit] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [p, appt, clinicalHistory, labResult, radResult, rxResult, admissionResult] = await Promise.all([
        patientService.getPatient(id),
        appointmentId ? appointmentService.getAppointment(appointmentId) : Promise.resolve(null),
        patientService.getPatientClinicalHistory(id),
        labService.listLabOrders({ patientId: id, limit: 20 }),
        radiologyService.listRadiologyRequests({ patientId: id, limit: 20 }),
        prescriptionService.listPrescriptions({ patientId: id, limit: 20 }),
        ipdService.listAdmissions({ patientId: id, status: 'Active', limit: 1 }),
      ])
      setPatient(p)
      setAppointment(appt)
      setHistory(clinicalHistory)
      setLabOrders(labResult.items || [])
      const radItems = radResult.items || []
      setRadiologyRequests(radItems)
      setPrescriptions(rxResult.items || [])
      setActiveAdmission(admissionResult.items?.[0] || null)

      // Issue 3 fix — listRadiologyRequests() only ever returns the bare
      // request (status/studyName/etc.); it never embeds the report
      // (findings/impression) or file list. This page used to stop there,
      // so a doctor could see a request had reached "Completed" but never
      // the actual findings or a way to open the images — the backend
      // already had everything, the frontend just never asked for it. The
      // per-request detail call (radiologyService.getRadiologyRequest,
      // the exact one radiology/RequestDetail.jsx already uses) is the
      // only endpoint that returns the report, so it's resolved here for
      // each Completed request in this already-bounded (≤20, patient-
      // scoped) list — never a second unbounded fetch.
      const completed = radItems.filter(r => r.status === 'Completed')
      const details = await Promise.all(
        completed.map(r => radiologyService.getRadiologyRequest(r._id).catch(() => null)),
      )
      const reportEntries = await Promise.all(
        details.filter(Boolean).map(async ({ request: req2, report }) => {
          if (!report) return [req2._id, null]
          const files = await Promise.all(
            (report.fileIds || []).map(fid => radiologyService.getRadiologyFileUrl(fid).then(m => ({ _id: fid, ...m })).catch(() => null)),
          )
          return [req2._id, { ...report, files: files.filter(Boolean) }]
        }),
      )
      setRadiologyReportById(Object.fromEntries(reportEntries))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [id, appointmentId])

  useEffect(() => { load() }, [load])

  if (loading) return <Layout title={t('pageTitles.patientRecord')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('pageTitles.patientRecord')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </Layout>
    )
  }
  if (!patient) return <Layout title={t('pageTitles.patientNotFound')}><p className="text-sm text-muted">No patient found for id {id}.</p></Layout>

  const visitId = appointment?.visitId || null
  const currentEntry = visitId ? history.find(h => String(h.visit._id) === String(visitId)) : null
  const latestConsultation = currentEntry?.consultations?.[0] || null
  const previousEntries = history.filter(h => String(h.visit._id) !== String(visitId))

  const visits = previousEntries.map(({ visit, consultations }) => ({
    id: visit._id,
    visitNumber: visit.visitNumber,
    date: visit.checkedInAt || visit.createdAt,
    type: visit.type,
    department: visit.departmentCode || '—',
    status: visit.status,
    isCurrent: false,
    treatmentResponse: consultations.find(c => c.treatmentResponse)?.treatmentResponse || null,
    consultations,
  }))

  function handleConsultationSaved() {
    load()
  }

  async function handleReviewLab(orderId) {
    try {
      await labService.reviewLabOrder(orderId)
      load()
    } catch (err) {
      alert(getErrorMessage(err))
    }
  }

  async function handleReviewRadiology(requestId) {
    try {
      await radiologyService.reviewRadiologyRequest(requestId)
      load()
    } catch (err) {
      alert(getErrorMessage(err))
    }
  }

  return (
    <Layout title={`Patient Record — ${patient.name}`}>
      <Button variant="ghost" onClick={() => navigate(-1)} className="mb-4 !px-0">← Back</Button>

      {appointment && (
        <div className="bg-brand-tint/60 border border-brand/20 rounded-xl px-4 py-3 mb-5 text-sm text-brand-dark flex flex-wrap items-center gap-2">
          <span className="font-medium">{t('consultation.todaysAppointment')}:</span> {appointment.date} · {appointment.time}{appointment.reason ? ` — ${appointment.reason}` : ''}
          <Badge status={appointment.status} />
        </div>
      )}

      {!visitId && (
        <div className="bg-warning-tint border border-warning/25 rounded-xl px-4 py-3 mb-5 text-sm text-warning">
          {appointmentId ? t('consultation.notCheckedIn') : t('consultation.noVisitSelected')}
        </div>
      )}

      <div className="flex flex-wrap gap-2 mb-5">
        <Button disabled={!visitId} onClick={() => setConsultOpen(true)}>
          {latestConsultation ? t('consultation.editConsultation') : t('consultation.startConsultation')}
        </Button>
        <Button variant="secondary" onClick={() => setLabOpen(true)}>+ Order Lab Test</Button>
        <Button variant="secondary" onClick={() => setRadOpen(true)}>{t('radiology.createRequest')}</Button>
        <Button variant="secondary" onClick={() => setRxOpen(true)}>+ Create Prescription</Button>
      </div>

      <section className="bg-surface border border-borderc rounded-xl p-5 shadow-card mb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <h2 className="font-display text-xl font-semibold text-ink">{patient.name}</h2>
              <Badge status={patient.status} />
            </div>
            <p className="text-sm text-muted font-mono">{patient.mrn}</p>
          </div>
        </div>
        <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-3 mt-5 text-sm">
          <Fact label="Age / Gender" value={`${patient.age ?? '—'} · ${translateGender(t, patient.gender)}`} />
          <Fact label="Department" value={patient.departmentCode} />
          <Fact label="Date of Birth" value={formatDate(patient.dob)} />
          <Fact label="Phone" value={patient.phone} mono />
        </dl>
      </section>

      {activeAdmission && (
        <section className="bg-brand-tint/60 border border-brand/20 rounded-xl px-4 py-3 mb-5 text-sm text-brand-dark flex flex-wrap items-center gap-2">
          <span className="font-medium">Active IPD Admission:</span> {activeAdmission.admissionNo} — {activeAdmission.reason}
          <Badge status={activeAdmission.status} />
        </section>
      )}

      {latestConsultation && (
        <section className="bg-surface border border-borderc rounded-xl p-5 shadow-card mb-5">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-display text-base font-semibold text-ink">Current Consultation</h3>
            <Badge status={latestConsultation.status} />
          </div>
          <p className="text-xs text-muted font-mono mb-3">{formatDateTime(latestConsultation.consultedAt)}</p>
          <p className="text-sm"><span className="font-medium">Complaint:</span> {latestConsultation.chiefComplaint || '—'}</p>
          {latestConsultation.diagnosisNotes && <p className="text-sm mt-1"><span className="font-medium">Diagnosis:</span> {latestConsultation.diagnosisNotes}</p>}
          {latestConsultation.treatmentPlan && <p className="text-sm mt-1"><span className="font-medium">Plan:</span> {latestConsultation.treatmentPlan}</p>}
          <div className="mt-4 pt-3 border-t border-borderc flex flex-wrap gap-2 items-center">
            <Button variant="secondary" onClick={() => setReportConfigOpen(true)}>
              📋 {t('patientReport.configureReport')}
            </Button>
          </div>
        </section>
      )}

      {(labOrders.length > 0 || radiologyRequests.length > 0) && (
        <section className="bg-surface border border-borderc rounded-xl p-5 shadow-card mb-5">
          <h3 className="font-display text-base font-semibold text-ink mb-3">Lab &amp; Radiology</h3>
          <div className="flex flex-col gap-3">
            {labOrders.map(o => (
              <div key={o._id} className="border border-borderc rounded-lg p-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-sm font-medium">{o.tests.map(t => t.name).join(', ')}</span>
                  <Badge status={o.status} />
                </div>
                <p className="text-xs text-muted font-mono mt-1">Ordered {formatDate(o.orderedAt)}</p>
                {o.status === 'Report Ready' && (
                  <div className="mt-2 text-sm flex flex-col gap-1">
                    {o.tests.filter(t => t.resultValue).map((t, i) => (
                      <p key={i}>{t.name}: {t.resultValue}{t.unit ? ` ${t.unit}` : ''}{t.abnormalFlag && t.abnormalFlag !== 'Normal' ? ` (${t.abnormalFlag})` : ''}</p>
                    ))}
                    {o.doctorReviewedAt ? (
                      <p className="text-xs text-success mt-1">✓ Reviewed {formatDateTime(o.doctorReviewedAt)}</p>
                    ) : (
                      <Button variant="secondary" className="self-start mt-1" onClick={() => handleReviewLab(o._id)}>Mark Reviewed</Button>
                    )}
                  </div>
                )}
              </div>
            ))}
            {radiologyRequests.map(r => {
              const report = radiologyReportById[r._id]
              return (
                <div key={r._id} className="border border-borderc rounded-lg p-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-sm font-medium">{r.studyName}</span>
                    <Badge status={r.status} />
                  </div>
                  <p className="text-xs text-muted font-mono mt-1">Requested {formatDate(r.requestedAt)}</p>
                  {r.status === 'Completed' && report && (
                    <div className="mt-2 text-sm flex flex-col gap-1.5">
                      {report.findings && <p><span className="font-medium">Findings:</span> {report.findings}</p>}
                      {report.impression && <p><span className="font-medium">Impression:</span> {report.impression}</p>}
                      {report.files?.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-1">
                          {report.files.map(f => (
                            <a key={f._id} href={f.url} target="_blank" rel="noreferrer" className="text-xs font-medium text-brand-dark hover:underline">
                              📄 {f.name}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  {r.status === 'Completed' && (
                    r.doctorReviewedAt ? (
                      <p className="text-xs text-success mt-1">✓ Reviewed {formatDateTime(r.doctorReviewedAt)}</p>
                    ) : (
                      <Button variant="secondary" className="mt-2" onClick={() => handleReviewRadiology(r._id)}>Mark Reviewed</Button>
                    )
                  )}
                </div>
              )
            })}
          </div>
        </section>
      )}

      {prescriptions.length > 0 && (
        <section className="bg-surface border border-borderc rounded-xl p-5 shadow-card mb-5">
          <h3 className="font-display text-base font-semibold text-ink mb-3">Prescriptions</h3>
          <div className="flex flex-col gap-3">
            {prescriptions.map(rx => (
              <div key={rx._id} className="border border-borderc rounded-lg p-4">
                <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                  <span className="text-sm font-medium">{rx.items.map(i => i.name).join(', ')}</span>
                  <Badge status={rx.status} />
                </div>
                <p className="text-xs text-muted font-mono">{formatDate(rx.prescribedAt)}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {previousEntries.length > 0 && (
        <section className="mb-5">
          <h3 className="font-display text-base font-semibold text-ink mb-3">{t('consultation.previousVisits')}</h3>
          <p className="text-xs text-muted mb-3">Read-only — open one to review its consultations.</p>
          <VisitList visits={visits} onOpen={setOpenVisit} emptyTitle={t('consultation.noClinicalHistory')} />
        </section>
      )}

      <ConsultationModal
        open={consultOpen} onClose={() => setConsultOpen(false)}
        patient={patient} visitId={visitId} appointmentId={appointment?._id}
        existing={latestConsultation} onSaved={handleConsultationSaved}
      />
      <LabOrderModal open={labOpen} onClose={() => setLabOpen(false)} patientName={patient.name} visitId={visitId} consultationId={latestConsultation?._id} onCreated={load} />
      <RadiologyRequestModal open={radOpen} onClose={() => setRadOpen(false)} patientName={patient.name} visitId={visitId} consultationId={latestConsultation?._id} onCreated={load} />
      <PrescriptionModal open={rxOpen} onClose={() => setRxOpen(false)} patientName={patient.name} visitId={visitId} consultationId={latestConsultation?._id} onCreated={load} />
      {latestConsultation && (
        <PatientReportConfigModal
          open={reportConfigOpen}
          onClose={() => setReportConfigOpen(false)}
          consultationId={latestConsultation._id}
          existingConfig={latestConsultation.patientReportConfig}
          onSaved={load}
        />
      )}

      <Modal open={!!openVisit} onClose={() => setOpenVisit(null)} title={openVisit ? `Visit #${openVisit.visitNumber} — ${formatDate(openVisit.date)}` : ''} wide>
        {openVisit && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge status={openVisit.status} />
              {openVisit.treatmentResponse && <Badge status={openVisit.treatmentResponse} />}
              <span className="text-xs text-muted">{openVisit.type} · {openVisit.department}</span>
            </div>
            {openVisit.consultations.length === 0 ? (
              <p className="text-sm text-muted">No consultation recorded for this visit.</p>
            ) : (
              openVisit.consultations.map(c => (
                <div key={c._id} className="border border-borderc rounded-lg p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <p className="text-sm font-medium text-ink">Consultation</p>
                    <Badge status={c.status} />
                  </div>
                  <p className="text-xs text-muted font-mono">{formatDateTime(c.consultedAt)}</p>
                  <p className="text-sm"><span className="font-medium">Chief Complaint:</span> {c.chiefComplaint || '—'}</p>
                  {c.diagnosisNotes && <p className="text-sm"><span className="font-medium">Diagnosis:</span> {c.diagnosisNotes}</p>}
                  {c.treatmentPlan && <p className="text-sm"><span className="font-medium">Treatment Plan:</span> {c.treatmentPlan}</p>}
                  {c.followUpDate && <p className="text-sm"><span className="font-medium">Follow-up:</span> {formatDate(c.followUpDate)}</p>}
                </div>
              ))
            )}
          </div>
        )}
      </Modal>
    </Layout>
  )
}

function Fact({ label, value, mono }) {
  return (
    <div>
      <dt className="text-xs text-muted uppercase tracking-wide mb-0.5">{label}</dt>
      <dd className={`text-ink ${mono ? 'font-mono text-xs' : ''}`}>{value || '—'}</dd>
    </div>
  )
}
