import React, { useEffect, useState } from 'react'
import * as ipdService from '../api/ipdService.js'
import * as patientService from '../api/patientService.js'
import * as appointmentService from '../api/appointmentService.js'
import { getErrorMessage } from '../api/errors.js'
import { useToast } from './Toast.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'
import Modal from './Modal.jsx'
import { Field, Input, Select, Textarea, Button } from './FormField.jsx'

const ADMISSION_TYPES = ['Emergency', 'Elective', 'Transfer', 'Other']

// Step 14F — real backend admission via POST /ipd/admissions (opens the
// admission at status 'Requested' and its own real Visit(type:'IPD') —
// the frontend never creates a Visit). A bed is claimed separately
// (POST /ipd/admissions/:id/bed-assignment, atomic on the backend) right
// after, in the same submit, to preserve the old single-step UX; if the
// bed claim fails (e.g. taken concurrently) the admission still exists
// and can be assigned a bed later from the IPD list.
//
// KNOWN GAP: GET /appointments/doctors (the staff directory used to
// populate a doctor picker) requires `appointments.view`, which the
// nursing role does not hold (confirmed in permissionCatalog.js) — so
// this modal cannot list doctors for the nursing role. Rather than
// inventing a raw-id text field, the doctor picker is disabled with an
// explicit notice when this call fails; see the Step 14F report.
export default function AdmitPatientModal({ open, onClose, onAdmitted }) {
  const { push } = useToast()
  const { t } = useTranslation()

  const [q, setQ] = useState('')
  const [matches, setMatches] = useState([])
  const [searching, setSearching] = useState(false)
  const [patient, setPatient] = useState(null)

  const [doctors, setDoctors] = useState(null)
  const [doctorsError, setDoctorsError] = useState(null)

  const [beds, setBeds] = useState(null)
  const [roomById, setRoomById] = useState({})
  const [wardById, setWardById] = useState({})
  const [form, setForm] = useState({ admittingDoctorId: '', bedId: '', admissionType: 'Elective', reason: '', diagnosis: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!open) return
    setQ(''); setMatches([]); setPatient(null)
    setForm({ admittingDoctorId: '', bedId: '', admissionType: 'Elective', reason: '', diagnosis: '' })
    setError(null)
    appointmentService.listDoctors()
      .then(list => { setDoctors(list); if (list.length) setForm(f => ({ ...f, admittingDoctorId: list[0]._id })) })
      .catch(err => { setDoctors([]); setDoctorsError(getErrorMessage(err)) })
    Promise.all([
      ipdService.listBeds({ status: 'Available', isActive: true, limit: 200 }),
      ipdService.listWards({ isActive: true, limit: 200 }),
      ipdService.listRooms({ isActive: true, limit: 500 }),
    ]).then(([bedResult, wardResult, roomResult]) => {
      setBeds(bedResult.items)
      setWardById(Object.fromEntries(wardResult.items.map(w => [w._id, w])))
      setRoomById(Object.fromEntries(roomResult.items.map(r => [r._id, r])))
      if (bedResult.items.length) setForm(f => ({ ...f, bedId: bedResult.items[0]._id }))
    }).catch(() => setBeds([]))
  }, [open])

  function bedLabel(b) {
    const ward = wardById[b.wardId]?.name
    const room = roomById[b.roomId]?.roomNumber
    return [ward, room ? `Room ${room}` : null, `Bed ${b.bedNumber}`].filter(Boolean).join(' · ')
  }

  useEffect(() => {
    const term = q.trim()
    if (!term) { setMatches([]); return }
    setSearching(true)
    const timer = setTimeout(async () => {
      try {
        const results = await patientService.searchPatients(term)
        setMatches(results)
      } catch {
        setMatches([])
      } finally {
        setSearching(false)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [q])

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!patient || !form.admittingDoctorId || !form.reason.trim()) return
    setSaving(true)
    setError(null)
    try {
      const admission = await ipdService.createAdmission({
        patientId: patient._id,
        admittingDoctorId: form.admittingDoctorId,
        admissionType: form.admissionType,
        reason: form.reason.trim(),
        diagnosis: form.diagnosis.trim() || undefined,
      })
      if (form.bedId) {
        try {
          await ipdService.assignBed(admission._id, form.bedId)
        } catch (bedErr) {
          push(`Admission created, but bed assignment failed: ${getErrorMessage(bedErr)} — assign a bed from the admission record.`, 'error')
          onAdmitted?.()
          onClose()
          return
        }
      }
      push('Patient admitted to IPD.', 'success')
      onAdmitted?.()
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
      push(getErrorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  const canSubmit = patient && form.admittingDoctorId && form.reason.trim() && !saving

  return (
    <Modal open={open} onClose={onClose} title={t('ipd.admitPatient')} wide>
      {error && <p className="text-sm text-danger mb-3">{error}</p>}
      {doctorsError && (
        <p className="text-sm text-warning mb-3">
          Doctor list unavailable — the nursing role does not hold the `appointments.view` permission required to look up staff. Ask an admin to grant it, or have a doctor/receptionist create this admission.
        </p>
      )}
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label={t('common.patient')} required>
          {patient ? (
            <div className="flex items-center justify-between border border-borderc rounded-lg p-2.5">
              <span className="text-sm">{patient.name} <span className="font-mono text-xs text-muted">— {patient.mrn}</span></span>
              <button type="button" onClick={() => setPatient(null)} className="text-xs text-brand-dark hover:underline">Change</button>
            </div>
          ) : (
            <>
              <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by name, MRN or phone…" />
              {searching && <p className="text-xs text-muted mt-1">Searching…</p>}
              {matches.length > 0 && (
                <div className="mt-2 flex flex-col gap-1.5 max-h-40 overflow-y-auto">
                  {matches.map(p => (
                    <button key={p._id} type="button" onClick={() => { setPatient(p); setQ('') }}
                      className="text-left text-sm border border-borderc rounded-lg px-3 py-2 hover:border-brand">
                      {p.name} <span className="font-mono text-xs text-muted">— {p.mrn}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </Field>

        <div className="grid sm:grid-cols-2 gap-4">
          <Field label={t('ipd.attendingDoctor')} required hint={doctorsError ? 'Unavailable — see notice above' : undefined}>
            <Select required disabled={!doctors?.length} value={form.admittingDoctorId} onChange={e => set('admittingDoctorId', e.target.value)}>
              {!doctors?.length && <option value="">No doctors available</option>}
              {doctors?.map(d => <option key={d._id} value={d._id}>{d.name} — {d.department}</option>)}
            </Select>
          </Field>
          <Field label={t('ipd.admissionType')}>
            <Select value={form.admissionType} onChange={e => set('admissionType', e.target.value)}>
              {ADMISSION_TYPES.map(t2 => <option key={t2}>{t2}</option>)}
            </Select>
          </Field>
        </div>

        <Field label={t('ipd.assignBed')} hint={beds && !beds.length ? t('ipd.noAvailableBeds') : undefined}>
          <Select value={form.bedId} onChange={e => set('bedId', e.target.value)}>
            {beds === null && <option value="">Loading beds…</option>}
            {beds?.length === 0 && <option value="">No beds available</option>}
            {beds?.map(b => <option key={b._id} value={b._id}>{bedLabel(b)}</option>)}
          </Select>
        </Field>

        <Field label={t('ipd.reason')} required>
          <Textarea rows={2} required value={form.reason} onChange={e => set('reason', e.target.value)} placeholder="Reason for admission…" />
        </Field>
        <Field label={t('ipd.diagnosis')}>
          <Textarea rows={2} value={form.diagnosis} onChange={e => set('diagnosis', e.target.value)} placeholder="Admitting diagnosis (optional)…" />
        </Field>

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" disabled={!canSubmit}>{t('ipd.admitPatient')}</Button>
        </div>
      </form>
    </Modal>
  )
}
