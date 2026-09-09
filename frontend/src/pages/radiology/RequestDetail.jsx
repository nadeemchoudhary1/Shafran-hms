import React, { useCallback, useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import FileUpload from '../../components/FileUpload.jsx'
import { Field, Input, Textarea, Button } from '../../components/FormField.jsx'
import * as radiologyService from '../../api/radiologyService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useToast } from '../../components/Toast.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { translateGender, translatePriority } from '../../utils/enumLabels.js'
import { formatDate, formatDateTime, todayISO } from '../../utils/dates.js'

const STAGES = ['Requested', 'Scheduled', 'Imaging Complete', 'Report Entered', 'File Uploaded', 'Completed']

// Step 14D — real backend workflow only, driven entirely by
// radiologyService.js's own state machine (radiologyStatus.js):
// Requested → (schedule) Scheduled → (completeImaging) Imaging Complete
// → (enterReport) Report Entered → (upload file) File Uploaded →
// (verify, requires ≥1 file) Completed. There is no reachable standalone
// "Verified" stage in this flow (verify sets the report Verified AND the
// request Completed in one call) and no file-delete endpoint exists —
// uploaded files can't be removed here, unlike the old mock UI.
export default function RadiologyRequestDetail() {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const { push } = useToast()
  const { t } = useTranslation()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [request, setRequest] = useState(null)
  const [report, setReport] = useState(null)
  const [patient, setPatient] = useState(null)
  const [fileMetas, setFileMetas] = useState([])
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)

  const [scheduledAt, setScheduledAt] = useState('')
  const [reportForm, setReportForm] = useState({ findings: '', impression: '', remarks: '' })

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { request: req, report: rep } = await radiologyService.getRadiologyRequest(orderId)
      setRequest(req)
      setReport(rep)
      setPatient(await patientService.getPatient(req.patientId))
      setReportForm({ findings: rep?.findings || '', impression: rep?.impression || '', remarks: rep?.remarks || '' })
      if (rep?.fileIds?.length) {
        const metas = await Promise.all(rep.fileIds.map(fid => radiologyService.getRadiologyFileUrl(fid).then(m => ({ _id: fid, ...m })).catch(() => null)))
        setFileMetas(metas.filter(Boolean))
      } else {
        setFileMetas([])
      }
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [orderId])

  useEffect(() => { load() }, [load])

  if (loading) return <Layout title={t('radiology.title')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('radiology.title')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </Layout>
    )
  }
  if (!request || !patient) {
    return <Layout title={t('pageTitles.requestNotFound')}><p className="text-sm text-muted">Radiology request not found.</p></Layout>
  }

  async function runAction(fn) {
    setBusy(true)
    try {
      await fn()
      await load()
    } catch (err) {
      push(getErrorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  function handleSchedule(e) {
    e.preventDefault()
    if (!scheduledAt) return
    runAction(async () => {
      await radiologyService.scheduleRadiologyRequest(request._id, new Date(scheduledAt).toISOString())
      push(t('radiology.requestScheduled'), 'success')
    })
  }

  function handleCompleteImaging() {
    runAction(async () => {
      await radiologyService.completeImaging(request._id)
      push(t('radiology.imagingComplete'), 'success')
    })
  }

  function handleSubmitReport(e) {
    e.preventDefault()
    runAction(async () => {
      await radiologyService.enterRadiologyReport(request._id, reportForm)
      push(t('radiology.reportDraftSaved'), 'success')
    })
  }

  async function handleUploadFile(file) {
    setUploading(true)
    try {
      await radiologyService.uploadRadiologyFile(request._id, file)
      push(t('radiology.fileUploaded', { name: file.name }), 'success')
      await load()
    } catch (err) {
      push(getErrorMessage(err), 'error')
    } finally {
      setUploading(false)
    }
  }

  async function handleViewFile(fileId) {
    try {
      const { url } = await radiologyService.getRadiologyFileUrl(fileId)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      push(getErrorMessage(err), 'error')
    }
  }

  function handleVerify() {
    if (!window.confirm(t('radiology.confirmVerifyReport'))) return
    runAction(async () => {
      await radiologyService.verifyRadiologyReport(request._id)
      push(t('radiology.reportVerified'), 'success')
    })
  }

  function handleCancel() {
    if (!window.confirm(t('radiology.confirmCancelRequest'))) return
    runAction(async () => {
      await radiologyService.updateRadiologyRequestStatus(request._id, 'Cancelled')
      push(t('radiology.requestCancelled'), 'success')
    })
  }

  const stageIndex = STAGES.indexOf(request.status)
  const canEnterReport = ['Imaging Complete', 'Report Entered'].includes(request.status)
  const canUpload = ['Report Entered', 'File Uploaded'].includes(request.status)
  const canVerify = request.status === 'File Uploaded'

  return (
    <Layout title={`${t('radiology.title')} — ${request.studyName}`}>
      <Button variant="ghost" onClick={() => navigate('/radiology/requests')} className="mb-4 !px-0">← Back to Requests</Button>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-1 flex flex-col gap-5">
          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <h3 className="font-display font-semibold text-ink mb-3">{t('common.patient')}</h3>
            <dl className="flex flex-col gap-2.5 text-sm">
              <Row label={t('common.name')} value={patient.name} />
              <Row label={t('common.mrn')} value={patient.mrn} mono />
              <Row label="Age / Gender" value={`${patient.age ?? '—'} · ${translateGender(t, patient.gender)}`} />
            </dl>
          </div>

          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <h3 className="font-display font-semibold text-ink mb-3">{t('radiology.createRequest').replace('+ ', '')}</h3>
            <dl className="flex flex-col gap-2.5 text-sm">
              <Row label="Request No." value={request.requestNo} mono />
              <Row label={t('radiology.studyType')} value={request.studyName} />
              <Row label="Modality" value={request.modality} />
              <Row label={t('common.priority')} value={translatePriority(t, request.priority)} />
              <Row label="Requested" value={formatDateTime(request.requestedAt)} />
              {request.scheduledAt && <Row label={t('radiology.scheduled')} value={formatDateTime(request.scheduledAt)} />}
              <Row label={t('common.notes')} value={request.clinicalIndication || '—'} />
              <div className="flex items-center justify-between pt-1"><span className="text-xs text-muted uppercase tracking-wide">{t('common.status')}</span><Badge status={request.status} /></div>
            </dl>
          </div>
        </div>

        <div className="lg:col-span-2 flex flex-col gap-5">
          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <h3 className="font-display font-semibold text-ink mb-4">Workflow</h3>
            <div className="flex items-center gap-2 flex-wrap mb-4 text-xs font-medium">
              {STAGES.map((s, i) => (
                <React.Fragment key={s}>
                  {i > 0 && <span className="text-muted">→</span>}
                  <span className={
                    "px-2.5 py-1 rounded-full border " +
                    (request.status === s ? 'border-saffron bg-saffron-tint text-saffron-dark' :
                      stageIndex > i ? 'border-success/30 bg-success-tint text-success' : 'border-borderc text-muted')
                  }>{s}</span>
                </React.Fragment>
              ))}
            </div>

            {request.status === 'Requested' && (
              <form onSubmit={handleSchedule} className="flex flex-wrap items-end gap-3">
                <Field label="Scheduled Date/Time" required>
                  <Input type="datetime-local" required min={`${todayISO()}T00:00`} value={scheduledAt} onChange={e => setScheduledAt(e.target.value)} />
                </Field>
                <Button type="submit" disabled={busy}>Schedule Study</Button>
              </form>
            )}
            {request.status === 'Scheduled' && <Button disabled={busy} onClick={handleCompleteImaging}>Complete Imaging</Button>}
            {request.status === 'Completed' && <p className="text-sm text-success font-medium">✓ Report verified and released to Doctor and Patient.</p>}
            {request.status === 'Cancelled' && <p className="text-sm text-danger font-medium">This request was cancelled.</p>}

            {['Requested', 'Scheduled'].includes(request.status) && (
              <Button variant="ghost" disabled={busy} onClick={handleCancel} className="!text-danger mt-2 self-start block">Cancel Request</Button>
            )}
          </div>

          {(canEnterReport || canUpload || request.status === 'Completed') && (
            <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
              <h3 className="font-display font-semibold text-ink mb-4">{t('nav.reports')}</h3>
              <form onSubmit={handleSubmitReport} className="flex flex-col gap-4">
                <Field label="Findings" required><Textarea rows={3} required value={reportForm.findings} onChange={e => setReportForm(f => ({ ...f, findings: e.target.value }))} disabled={!canEnterReport} placeholder="Describe the imaging findings…" /></Field>
                <Field label="Impression" required><Textarea rows={2} required value={reportForm.impression} onChange={e => setReportForm(f => ({ ...f, impression: e.target.value }))} disabled={!canEnterReport} placeholder="Overall clinical impression…" /></Field>
                <Field label={t('common.notes')}><Input value={reportForm.remarks} onChange={e => setReportForm(f => ({ ...f, remarks: e.target.value }))} disabled={!canEnterReport} /></Field>
                {canEnterReport && (
                  <div className="flex justify-end gap-2 pt-1">
                    <Button type="submit" variant="secondary" disabled={busy}>Save Draft</Button>
                  </div>
                )}
              </form>
            </div>
          )}

          {(canUpload || request.status === 'Completed') && (
            <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
              <h3 className="font-display font-semibold text-ink mb-4">{t('nav.files')}</h3>
              <FileUpload
                files={fileMetas}
                disabled={!canUpload}
                uploading={uploading}
                onUpload={handleUploadFile}
                onView={handleViewFile}
              />
              {canVerify && (
                <Button className="mt-4" disabled={busy} onClick={handleVerify}>{t('radiology.verifyReport')}</Button>
              )}
            </div>
          )}
        </div>
      </div>
    </Layout>
  )
}

function Row({ label, value, mono }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-muted uppercase tracking-wide">{label}</span>
      <span className={mono ? 'font-mono text-xs' : 'text-right'}>{value}</span>
    </div>
  )
}
