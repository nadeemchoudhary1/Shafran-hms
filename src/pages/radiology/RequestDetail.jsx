import React, { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import FileUpload from '../../components/FileUpload.jsx'
import { Field, Input, Textarea, Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import { useToast } from '../../components/Toast.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate, formatDateTime, todayISO } from '../../utils/dates.js'

const STAGES = ['Pending', 'Scheduled', 'In Progress', 'Report Pending', 'Verified']
const NEXT = { Pending: 'Scheduled', Scheduled: 'In Progress', 'In Progress': 'Report Pending' }
const ACTION_LABEL = { Pending: 'Schedule Study', Scheduled: 'Start Imaging', 'In Progress': 'Complete Imaging' }

export default function RadiologyRequestDetail() {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const { currentUser } = useAuth()
  const { state, updateRadiologyStatus, saveRadiologyReport, addFile, removeFile } = useActions()
  const { push } = useToast()
  const { t } = useTranslation()

  const order = state.radiologyOrders.find(o => o.id === orderId)
  const patient = order && state.patients.find(p => p.id === order.patientId)
  const doctor = order && state.doctors.find(d => d.id === order.doctorId)
  const report = order && state.radiologyReports.find(r => r.radiologyOrderId === order.id)
  const attachedFiles = state.files.filter(f => f.relatedType === 'radiologyOrder' && f.relatedId === order?.id)

  const [form, setForm] = useState(report || { findings: '', impression: '', radiologist: currentUser.name })

  if (!order || !patient) {
    return <Layout title="Request not found"><p className="text-sm text-muted">Radiology request not found.</p></Layout>
  }

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  function advanceStatus() {
    const next = NEXT[order.status]
    const extra = next === 'Scheduled' ? { scheduledAt: `${todayISO()}T${new Date().toTimeString().slice(0, 5)}` } : undefined
    updateRadiologyStatus(order.id, next, extra)
    push(`Request marked "${next}".`, 'success')
  }

  function submitReport(verify) {
    saveRadiologyReport({ radiologyOrderId: order.id, patientId: patient.id, studyType: order.studyType, ...form }, verify, attachedFiles.map(f => f.id))
    push(verify ? 'Report verified — now visible to Doctor and Patient.' : 'Report draft saved.', 'success')
  }

  function handleUploaded(meta) {
    addFile({ ...meta, patientId: patient.id, relatedType: 'radiologyOrder', relatedId: order.id })
  }

  return (
    <Layout title={`${t('radiology.title')} — ${order.studyType}`}>
      <Button variant="ghost" onClick={() => navigate('/radiology/requests')} className="mb-4 !px-0">← Back to Requests</Button>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-1 flex flex-col gap-5">
          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <h3 className="font-display font-semibold text-ink mb-3">{t('common.patient')}</h3>
            <dl className="flex flex-col gap-2.5 text-sm">
              <Row label={t('common.name')} value={patient.name} />
              <Row label={t('common.mrn')} value={patient.id} mono />
              <Row label="Age / Gender" value={`${patient.age} · ${patient.gender}`} />
              <Row label={t('common.doctor')} value={doctor?.name} />
            </dl>
          </div>

          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <h3 className="font-display font-semibold text-ink mb-3">{t('radiology.createRequest').replace('+ ', '')}</h3>
            <dl className="flex flex-col gap-2.5 text-sm">
              <Row label={t('radiology.studyType')} value={order.studyType} />
              <Row label="Body Part" value={order.bodyPart || '—'} />
              <Row label={t('common.priority')} value={order.priority} />
              <Row label="Ordered" value={formatDateTime(order.createdAt)} />
              <Row label={t('common.notes')} value={order.notes || '—'} />
              <div className="flex items-center justify-between pt-1"><span className="text-xs text-muted uppercase tracking-wide">{t('common.status')}</span><Badge status={order.status} /></div>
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
                    (order.status === s ? 'border-saffron bg-saffron-tint text-saffron-dark' :
                      STAGES.indexOf(order.status) > i ? 'border-success/30 bg-success-tint text-success' : 'border-borderc text-muted')
                  }>{s}</span>
                </React.Fragment>
              ))}
            </div>
            {NEXT[order.status] && <Button onClick={advanceStatus}>{ACTION_LABEL[order.status]}</Button>}
            {order.status === 'Verified' && <p className="text-sm text-success font-medium">✓ Report verified and released to Doctor and Patient.</p>}
          </div>

          {(order.status === 'Report Pending' || order.status === 'Verified') && (
            <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
              <h3 className="font-display font-semibold text-ink mb-4">{t('nav.reports')}</h3>
              <form onSubmit={e => { e.preventDefault(); submitReport(order.status === 'Report Pending' && report) }} className="flex flex-col gap-4">
                <Field label="Findings" required><Textarea rows={3} required value={form.findings} onChange={e => set('findings', e.target.value)} disabled={order.status === 'Verified'} placeholder="Describe the imaging findings…" /></Field>
                <Field label="Impression" required><Textarea rows={2} required value={form.impression} onChange={e => set('impression', e.target.value)} disabled={order.status === 'Verified'} placeholder="Overall clinical impression…" /></Field>
                <Field label="Radiologist"><Input value={form.radiologist} onChange={e => set('radiologist', e.target.value)} disabled={order.status === 'Verified'} /></Field>
                {order.status !== 'Verified' && (
                  <div className="flex justify-end gap-2 pt-1">
                    <Button type="submit" variant="secondary">Save Draft</Button>
                    <Button type="button" onClick={() => submitReport(true)}>{t('radiology.verifyReport')}</Button>
                  </div>
                )}
              </form>
            </div>
          )}

          {(order.status === 'Report Pending' || order.status === 'Verified') && (
            <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
              <h3 className="font-display font-semibold text-ink mb-4">{t('nav.files')}</h3>
              <FileUpload
                files={attachedFiles}
                disabled={order.status === 'Verified'}
                onUploaded={meta => { handleUploaded(meta) }}
                onRemove={fileId => removeFile(fileId)}
              />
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
