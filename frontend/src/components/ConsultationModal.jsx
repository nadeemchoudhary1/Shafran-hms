import React, { useEffect, useState } from 'react'
import * as consultationService from '../api/consultationService.js'
import { getErrorMessage } from '../api/errors.js'
import { useToast } from './Toast.jsx'
import { useTranslation } from '../i18n/I18nContext.jsx'
import Modal from './Modal.jsx'
import Badge from './Badge.jsx'
import { Field, Input, Textarea, Button } from './FormField.jsx'
import { todayISO } from '../utils/dates.js'

const EMPTY = {
  chiefComplaint: '', history: '', examination: '', diagnosisNotes: '',
  investigationAdvised: '', treatmentPlan: '', advice: '',
  followUpDate: '', referral: '', notes: '',
}

// Step 14C — real backend data only. `existing` is a real Consultation
// document (or null for a fresh one). LOCKED_CONSULTATION_STATUSES
// (Finalized/Amended) are enforced server-side — this modal mirrors that
// by going read-only rather than pretending an edit would succeed; the
// only path to change a finalized record is the dedicated amend endpoint
// (already implemented server-side), never a silent local overwrite.
//
// The mock UI's single free-text "Diagnosis"/"Investigation Advised"
// fields are kept as-is (no redesign) and mapped onto the backend's
// `diagnosisNotes` (free text) and a single-entry `investigations: [{
// type: 'Lab', name }]` respectively — the richer structured multi-entry
// diagnoses[]/investigations[] editor isn't exposed here to avoid
// expanding this form.
export default function ConsultationModal({ open, onClose, patient, visitId, appointmentId, existing, onSaved }) {
  const { push } = useToast()
  const { t } = useTranslation()
  const [form, setForm] = useState(EMPTY)
  const [amending, setAmending] = useState(false)
  const [amendReason, setAmendReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!open) return
    setForm(existing ? toForm(existing) : EMPTY)
    setAmending(false)
    setAmendReason('')
    setError(null)
  }, [open, existing])

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  function toForm(c) {
    return {
      chiefComplaint: c.chiefComplaint || '',
      history: c.history || '',
      examination: c.examination || '',
      diagnosisNotes: c.diagnosisNotes || '',
      investigationAdvised: c.investigations?.[0]?.name || '',
      treatmentPlan: c.treatmentPlan || '',
      advice: c.advice || '',
      followUpDate: c.followUpDate ? String(c.followUpDate).slice(0, 10) : '',
      referral: c.referral || '',
      notes: c.notes || '',
    }
  }

  function toPayload() {
    return {
      chiefComplaint: form.chiefComplaint,
      history: form.history || undefined,
      examination: form.examination || undefined,
      diagnosisNotes: form.diagnosisNotes || undefined,
      investigations: form.investigationAdvised ? [{ type: 'Lab', name: form.investigationAdvised }] : [],
      treatmentPlan: form.treatmentPlan || undefined,
      advice: form.advice || undefined,
      referral: form.referral || undefined,
      notes: form.notes || undefined,
      followUpRequired: !!form.followUpDate,
      followUpDate: form.followUpDate || undefined,
    }
  }

  const isLocked = existing && ['Finalized', 'Amended'].includes(existing.status) && !amending

  async function handleSaveDraft(e) {
    e.preventDefault()
    await save('Draft')
  }

  async function handleFinalize(e) {
    e.preventDefault()
    if (!window.confirm(t('consultation.finalizeConfirm'))) return
    const saved = await save('In Progress')
    if (!saved) return
    setSaving(true)
    try {
      const finalized = await consultationService.finalizeConsultation(saved._id)
      push(t('consultation.consultationFinalized'), 'success')
      onSaved?.(finalized)
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
      push(getErrorMessage(err) || t('consultation.saveFailed'), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function save(status) {
    setSaving(true)
    setError(null)
    try {
      let saved
      if (existing) {
        saved = await consultationService.updateConsultation(existing._id, { ...toPayload(), status })
      } else {
        saved = await consultationService.createConsultation({ visitId, appointmentId, ...toPayload(), status })
      }
      push(t('consultation.consultationSaved'), 'success')
      onSaved?.(saved)
      return saved
    } catch (err) {
      setError(getErrorMessage(err))
      push(getErrorMessage(err) || t('consultation.saveFailed'), 'error')
      return null
    } finally {
      setSaving(false)
    }
  }

  async function handleSaveAmendment(e) {
    e.preventDefault()
    if (!amendReason.trim()) return
    setSaving(true)
    setError(null)
    try {
      const amended = await consultationService.amendConsultation(existing._id, { reason: amendReason.trim(), changes: toPayload() })
      push(t('consultation.consultationAmended'), 'success')
      onSaved?.(amended)
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
      push(getErrorMessage(err) || t('consultation.saveFailed'), 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Consultation — ${patient?.name || ''}`} wide>
      {existing && (
        <div className="flex items-center gap-2 mb-4">
          <Badge status={existing.status} />
          {existing.status === 'Finalized' || existing.status === 'Amended' ? (
            !amending && <Button type="button" variant="secondary" onClick={() => setAmending(true)}>{t('consultation.amend')}</Button>
          ) : null}
        </div>
      )}
      {isLocked && <p className="text-xs text-muted mb-4">{t('consultation.finalizedNotice')}</p>}
      {error && <p className="text-sm text-danger mb-3">{error}</p>}

      <form onSubmit={amending ? handleSaveAmendment : handleSaveDraft} className="flex flex-col gap-4">
        <fieldset disabled={isLocked || saving} className="flex flex-col gap-4">
          <Field label="Chief Complaint" required><Textarea rows={2} required value={form.chiefComplaint} onChange={e => set('chiefComplaint', e.target.value)} /></Field>
          <Field label="History"><Textarea rows={2} value={form.history} onChange={e => set('history', e.target.value)} /></Field>
          <Field label="Examination"><Textarea rows={2} value={form.examination} onChange={e => set('examination', e.target.value)} /></Field>
          <Field label="Diagnosis"><Textarea rows={2} value={form.diagnosisNotes} onChange={e => set('diagnosisNotes', e.target.value)} /></Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Investigation Advised"><Input value={form.investigationAdvised} onChange={e => set('investigationAdvised', e.target.value)} placeholder="e.g. CBC" /></Field>
            <Field label="Follow-up Date"><Input type="date" min={todayISO()} value={form.followUpDate} onChange={e => set('followUpDate', e.target.value)} /></Field>
          </div>
          <Field label="Treatment Plan"><Textarea rows={2} value={form.treatmentPlan} onChange={e => set('treatmentPlan', e.target.value)} /></Field>
          <Field label="Doctor Advice"><Textarea rows={2} value={form.advice} onChange={e => set('advice', e.target.value)} /></Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Referral"><Input value={form.referral} onChange={e => set('referral', e.target.value)} placeholder="e.g. Radiology" /></Field>
            <Field label="Notes"><Input value={form.notes} onChange={e => set('notes', e.target.value)} /></Field>
          </div>
        </fieldset>

        {amending && (
          <Field label={t('consultation.amendReason')} required>
            <Textarea rows={2} required value={amendReason} onChange={e => setAmendReason(e.target.value)} />
          </Field>
        )}

        <div className="flex justify-end gap-2 pt-1">
          {amending ? (
            <>
              <Button type="button" variant="secondary" disabled={saving} onClick={() => setAmending(false)}>{t('consultation.cancelAmend')}</Button>
              <Button type="submit" disabled={saving || !amendReason.trim()}>{t('consultation.saveAmendment')}</Button>
            </>
          ) : !isLocked ? (
            <>
              <Button type="submit" variant="secondary" disabled={saving}>{t('consultation.saveDraft')}</Button>
              <Button type="button" disabled={saving} onClick={handleFinalize}>{t('consultation.completeAndFinalize')}</Button>
            </>
          ) : (
            <Button type="button" variant="secondary" onClick={onClose}>{t('common.close')}</Button>
          )}
        </div>
      </form>
    </Modal>
  )
}
