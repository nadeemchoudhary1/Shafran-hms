import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import { Button } from '../../components/FormField.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import * as consultationService from '../../api/consultationService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { todayISO, formatDate } from '../../utils/dates.js'

// Step 14C — real backend data only. `listConsultations` auto-scopes a
// doctor-role caller to their own consultations server-side; the
// upcoming-follow-up filter is applied to that already-scoped set
// client-side (no server query param exists for followUpDate ranges).
// No second follow-up model — reuses Consultation.followUpDate exactly
// like Patient Portal's own Follow-ups page. Patient name/MRN isn't
// returned by GET /consultations (no populate option on that endpoint,
// unlike appointments), so each unique patient is resolved individually
// via the same GET /patients/:id the doctor already has access to.
export default function DoctorFollowUps() {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [rows, setRows] = useState([])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const today = todayISO()
      const { items } = await consultationService.listConsultations({ limit: 100 })
      const upcoming = items
        .filter(c => c.followUpDate && String(c.followUpDate).slice(0, 10) >= today)
        .sort((a, b) => String(a.followUpDate).localeCompare(String(b.followUpDate)))

      const uniquePatientIds = [...new Set(upcoming.map(c => c.patientId))]
      const patients = await Promise.all(uniquePatientIds.map(pid => patientService.getPatient(pid).catch(() => null)))
      const patientById = Object.fromEntries(uniquePatientIds.map((pid, i) => [pid, patients[i]]))

      setRows(upcoming.map(c => ({ ...c, patient: patientById[c.patientId] })))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (error) {
    return (
      <Layout title={t('nav.followUps')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </Layout>
    )
  }

  return (
    <Layout title={t('nav.followUps')}>
      {loading ? (
        <p className="text-sm text-muted">{t('common.loading')}</p>
      ) : (
        <DataTable
          keyField="_id"
          emptyTitle="No upcoming follow-ups"
          columns={[
            { key: 'patient', label: t('common.patient'), render: r => r.patient?.name || '—' },
            { key: 'mrn', label: t('common.mrn'), render: r => <span className="font-mono text-xs">{r.patient?.mrn || '—'}</span> },
            { key: 'diagnosis', label: 'Last Diagnosis', render: r => r.diagnosisNotes || '—' },
            { key: 'followUpDate', label: 'Follow-up Date', render: r => formatDate(r.followUpDate) },
          ]}
          rows={rows}
          onRowClick={r => r.patient && navigate(`/doctor/patients/${r.patient._id}`)}
        />
      )}
    </Layout>
  )
}
