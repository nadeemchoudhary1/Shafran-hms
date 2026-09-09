import React, { useCallback, useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import { Field, Input, Textarea, Select, Button } from '../../components/FormField.jsx'
import * as ipdService from '../../api/ipdService.js'
import * as nursingService from '../../api/nursingService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useToast } from '../../components/Toast.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate, formatDateTime } from '../../utils/dates.js'

const EMPTY_VITALS = { temperatureC: '', heartRate: '', respiratoryRate: '', bpSystolic: '', bpDiastolic: '', spo2: '', weightKg: '', heightCm: '', painScore: '', remarks: '' }

// Step 14F — real backend data only. Vitals use the backend's exact
// field names (temperatureC/heartRate/respiratoryRate/bpSystolic/
// bpDiastolic/spo2/weightKg/heightCm/painScore/remarks) — not the old
// mock's temperature/bloodPressure(string)/pulse/respirationRate.
// Transfer claims the new bed before releasing the old one (backend,
// atomic) and preserves the full BedAssignment history — never
// overwrites it. Discharge releases the bed and locks the admission in
// one backend call.
export default function IPDPatientDetail() {
  const { admissionId } = useParams()
  const navigate = useNavigate()
  const { push } = useToast()
  const { t } = useTranslation()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [admission, setAdmission] = useState(null)
  const [patient, setPatient] = useState(null)
  const [vitalsHistory, setVitalsHistory] = useState([])
  const [notes, setNotes] = useState([])
  const [availableBeds, setAvailableBeds] = useState([])
  const [wardById, setWardById] = useState({})
  const [roomById, setRoomById] = useState({})

  const [vitalsForm, setVitalsForm] = useState(EMPTY_VITALS)
  const [note, setNote] = useState('')
  const [transferBed, setTransferBed] = useState('')
  const [busy, setBusy] = useState(false)
  const [dischargeOpen, setDischargeOpen] = useState(false)
  const [dischargeForm, setDischargeForm] = useState({ dischargeReason: '', dischargeSummary: '' })

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const adm = await ipdService.getAdmission(admissionId)
      setAdmission(adm)
      const [p, vitalsResult, notesResult, bedResult, wardResult, roomResult] = await Promise.all([
        patientService.getPatient(adm.patientId),
        nursingService.listVitals(admissionId, { limit: 50 }),
        nursingService.listNursingNotes(admissionId, { limit: 50 }),
        ipdService.listBeds({ status: 'Available', isActive: true, limit: 200 }),
        ipdService.listWards({ limit: 200 }),
        ipdService.listRooms({ limit: 500 }),
      ])
      setPatient(p)
      setVitalsHistory(vitalsResult.items)
      setNotes(notesResult.items)
      setAvailableBeds(bedResult.items)
      setWardById(Object.fromEntries(wardResult.items.map(w => [w._id, w])))
      setRoomById(Object.fromEntries(roomResult.items.map(r => [r._id, r])))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [admissionId])

  useEffect(() => { load() }, [load])

  if (loading) return <Layout title={t('ipd.title')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('ipd.title')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </Layout>
    )
  }
  if (!admission || !patient) {
    return <Layout title={t('pageTitles.admissionNotFound')}><p className="text-sm text-muted">Admission record not found.</p></Layout>
  }

  function bedLabel(b) {
    const ward = wardById[b.wardId]?.name
    const room = roomById[b.roomId]?.roomNumber
    return [ward, room ? `Room ${room}` : null, `Bed ${b.bedNumber}`].filter(Boolean).join(' · ')
  }

  const currentBedLabel = admission.currentBedId
    ? [wardById[admission.currentWardId]?.name, roomById[admission.currentRoomId]?.roomNumber ? `Room ${roomById[admission.currentRoomId].roomNumber}` : null, `Bed ${availableBeds.find(b => b._id === admission.currentBedId)?.bedNumber || ''}`].filter(Boolean).join(' · ')
    : '—'

  async function submitVitals(e) {
    e.preventDefault()
    const payload = {}
    for (const [k, v] of Object.entries(vitalsForm)) {
      if (v === '') continue
      payload[k] = k === 'remarks' ? v : Number(v)
    }
    if (Object.keys(payload).length === 0) return
    setBusy(true)
    try {
      await nursingService.recordVitals(admissionId, payload)
      push(t('ipd.vitalsRecorded'), 'success')
      setVitalsForm(EMPTY_VITALS)
      await load()
    } catch (err) {
      push(getErrorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function submitNote(e) {
    e.preventDefault()
    if (!note.trim()) return
    setBusy(true)
    try {
      await nursingService.createNursingNote(admissionId, { content: note.trim() })
      push(t('ipd.nursingNoteAdded'), 'success')
      setNote('')
      await load()
    } catch (err) {
      push(getErrorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleDischarge(e) {
    e.preventDefault()
    if (!dischargeForm.dischargeReason.trim()) return
    setBusy(true)
    try {
      await ipdService.dischargeAdmission(admissionId, {
        dischargeReason: dischargeForm.dischargeReason.trim(),
        dischargeSummary: dischargeForm.dischargeSummary.trim() || undefined,
      })
      push(t('ipd.patientDischarged'), 'success')
      setDischargeOpen(false)
      await load()
    } catch (err) {
      push(getErrorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleTransfer() {
    if (!transferBed) return
    setBusy(true)
    try {
      await ipdService.transferAdmission(admissionId, transferBed)
      push(t('ipd.patientTransferred'), 'success')
      setTransferBed('')
      await load()
    } catch (err) {
      push(getErrorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  const isActive = ['Admitted', 'Active', 'Discharge Requested'].includes(admission.status)

  return (
    <Layout title={`${t('ipd.title')} — ${patient.name}`}>
      <Button variant="ghost" onClick={() => navigate('/nursing/ipd')} className="mb-4 !px-0">← {t('common.back')}</Button>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-1 flex flex-col gap-5">
          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-semibold text-ink">{t('ipd.admissionDetails')}</h3>
              <Badge status={admission.status} />
            </div>
            <dl className="flex flex-col gap-2.5 text-sm">
              <Row label={t('common.patient')} value={patient.name} />
              <Row label={t('common.mrn')} value={patient.mrn} mono />
              <Row label={t('ipd.admissionNo')} value={admission.admissionNo} mono />
              <Row label={t('ipd.bed')} value={currentBedLabel} />
              <Row label={t('ipd.admissionDate')} value={formatDate(admission.admissionDateTime)} />
              <Row label={t('ipd.reason')} value={admission.reason} />
              <Row label={t('ipd.diagnosis')} value={admission.diagnosis || '—'} />
            </dl>
            {isActive && (
              <div className="flex flex-col gap-3 mt-4 pt-4 border-t border-borderc">
                <div className="flex gap-2">
                  <Select value={transferBed} onChange={e => setTransferBed(e.target.value)} className="!w-full">
                    <option value="">{t('ipd.transferPatient')}…</option>
                    {availableBeds.map(b => <option key={b._id} value={b._id}>{bedLabel(b)}</option>)}
                  </Select>
                  <Button variant="secondary" disabled={!transferBed || busy} onClick={handleTransfer}>{t('ipd.transferPatient')}</Button>
                </div>
                <Button variant="danger" disabled={busy} onClick={() => setDischargeOpen(o => !o)}>{t('ipd.dischargePatient')}</Button>
                {dischargeOpen && (
                  <form onSubmit={handleDischarge} className="flex flex-col gap-2 pt-2 border-t border-borderc">
                    <Field label={t('ipd.dischargeReason')} required>
                      <Textarea rows={2} required value={dischargeForm.dischargeReason} onChange={e => setDischargeForm(f => ({ ...f, dischargeReason: e.target.value }))} />
                    </Field>
                    <Field label={t('ipd.dischargeSummary')}>
                      <Textarea rows={2} value={dischargeForm.dischargeSummary} onChange={e => setDischargeForm(f => ({ ...f, dischargeSummary: e.target.value }))} />
                    </Field>
                    <Button type="submit" variant="danger" disabled={busy} className="self-end">{t('common.confirm')}</Button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 flex flex-col gap-5">
          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <h3 className="font-display font-semibold text-ink mb-4">{t('ipd.updateVitals')}</h3>
            {isActive && (
              <form onSubmit={submitVitals} className="grid sm:grid-cols-3 gap-3 mb-4">
                <Field label={t('ipd.temperature')}><Input type="number" step="0.1" value={vitalsForm.temperatureC} onChange={e => setVitalsForm(f => ({ ...f, temperatureC: e.target.value }))} placeholder="37.0" /></Field>
                <Field label={t('ipd.heartRate')}><Input type="number" value={vitalsForm.heartRate} onChange={e => setVitalsForm(f => ({ ...f, heartRate: e.target.value }))} placeholder="76" /></Field>
                <Field label={t('ipd.respiratoryRate')}><Input type="number" value={vitalsForm.respiratoryRate} onChange={e => setVitalsForm(f => ({ ...f, respiratoryRate: e.target.value }))} placeholder="16" /></Field>
                <Field label={t('ipd.bpSystolic')}><Input type="number" value={vitalsForm.bpSystolic} onChange={e => setVitalsForm(f => ({ ...f, bpSystolic: e.target.value }))} placeholder="120" /></Field>
                <Field label={t('ipd.bpDiastolic')}><Input type="number" value={vitalsForm.bpDiastolic} onChange={e => setVitalsForm(f => ({ ...f, bpDiastolic: e.target.value }))} placeholder="80" /></Field>
                <Field label={t('ipd.spo2')}><Input type="number" value={vitalsForm.spo2} onChange={e => setVitalsForm(f => ({ ...f, spo2: e.target.value }))} placeholder="98" /></Field>
                <Field label={t('ipd.weight')}><Input type="number" step="0.1" value={vitalsForm.weightKg} onChange={e => setVitalsForm(f => ({ ...f, weightKg: e.target.value }))} /></Field>
                <Field label={t('ipd.height')}><Input type="number" step="0.1" value={vitalsForm.heightCm} onChange={e => setVitalsForm(f => ({ ...f, heightCm: e.target.value }))} /></Field>
                <Field label={t('ipd.painScore')}><Input type="number" min={0} max={10} value={vitalsForm.painScore} onChange={e => setVitalsForm(f => ({ ...f, painScore: e.target.value }))} /></Field>
                <div className="sm:col-span-3"><Field label={t('ipd.remarks')}><Input value={vitalsForm.remarks} onChange={e => setVitalsForm(f => ({ ...f, remarks: e.target.value }))} /></Field></div>
                <div className="sm:col-span-3"><Button type="submit" disabled={busy} className="w-full">{t('common.save')}</Button></div>
              </form>
            )}
            <p className="text-xs font-medium text-muted uppercase tracking-wide mb-2">{t('ipd.vitalsHistory')}</p>
            <div className="flex flex-col divide-y divide-borderc max-h-56 overflow-y-auto">
              {vitalsHistory.length === 0 && <p className="text-sm text-muted py-2">No vitals recorded yet.</p>}
              {vitalsHistory.map(v => (
                <div key={v._id} className="py-2 text-sm flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {[
                      v.temperatureC != null && `${t('ipd.temperature').split(' (')[0]}: ${v.temperatureC}°C`,
                      (v.bpSystolic != null || v.bpDiastolic != null) && `BP: ${v.bpSystolic ?? '—'}/${v.bpDiastolic ?? '—'}`,
                      v.heartRate != null && `HR: ${v.heartRate}`,
                      v.spo2 != null && `SpO₂: ${v.spo2}%`,
                    ].filter(Boolean).join(' · ') || '—'}
                  </span>
                  <span className="text-xs text-muted font-mono">{formatDateTime(v.recordedAt)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
            <h3 className="font-display font-semibold text-ink mb-4">{t('ipd.nursingNotes')}</h3>
            {isActive && (
              <form onSubmit={submitNote} className="flex flex-col gap-2 mb-4">
                <Textarea rows={2} value={note} onChange={e => setNote(e.target.value)} placeholder="Add a nursing / ward note…" />
                <Button type="submit" disabled={busy} className="self-end">{t('ipd.addNote')}</Button>
              </form>
            )}
            <div className="flex flex-col gap-3 max-h-64 overflow-y-auto">
              {notes.length === 0 && <p className="text-sm text-muted">No notes yet.</p>}
              {notes.map(n => (
                <div key={n._id} className="text-sm bg-base/60 rounded-md px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <p>{n.content}</p>
                    {n.status === 'Amended' && <Badge status="Amended" />}
                  </div>
                  <p className="text-xs text-muted mt-1 font-mono">{formatDateTime(n.recordedAt)}</p>
                </div>
              ))}
            </div>
          </div>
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
