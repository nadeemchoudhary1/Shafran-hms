import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import AdmitPatientModal from '../../components/AdmitPatientModal.jsx'
import { Button } from '../../components/FormField.jsx'
import * as ipdService from '../../api/ipdService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate } from '../../utils/dates.js'

// Step 14F — real backend data only (one bounded page, limit 100).
// `listAdmissions` isn't scoped to a single doctor/patient for the
// `nursing` role (any nurse may act on any admission, matching the real
// workflow) — never a full-hospital fetch beyond this bounded page.
// Ward/room/bed names aren't embedded in the admission response (no
// populate option) — resolved from the same bounded ward/room/bed
// catalog lookups used across this module.
export default function NursingIPD() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [admitOpen, setAdmitOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [admissions, setAdmissions] = useState([])
  const [patientById, setPatientById] = useState({})
  const [wardById, setWardById] = useState({})
  const [bedById, setBedById] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [admResult, wardResult, bedResult] = await Promise.all([
        ipdService.listAdmissions({ limit: 100 }),
        ipdService.listWards({ limit: 200 }),
        ipdService.listBeds({ limit: 500 }),
      ])
      setAdmissions(admResult.items)
      setWardById(Object.fromEntries(wardResult.items.map(w => [w._id, w])))
      setBedById(Object.fromEntries(bedResult.items.map(b => [b._id, b])))
      const uniqueIds = [...new Set(admResult.items.map(a => a.patientId))]
      const patients = await Promise.all(uniqueIds.map(pid => patientService.getPatient(pid).catch(() => null)))
      setPatientById(Object.fromEntries(uniqueIds.map((pid, i) => [pid, patients[i]])))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  function bedLabel(a) {
    if (!a.currentBedId) return '—'
    const bed = bedById[a.currentBedId]
    const ward = wardById[a.currentWardId]?.name
    return [ward, bed ? `Bed ${bed.bedNumber}` : null].filter(Boolean).join(' · ') || '—'
  }

  if (loading) return <Layout title={t('ipd.title')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('ipd.title')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </Layout>
    )
  }

  return (
    <Layout title={t('ipd.title')}>
      <div className="flex flex-col gap-4">
        <div className="flex justify-end">
          <Button onClick={() => setAdmitOpen(true)}>+ {t('ipd.admitPatient')}</Button>
        </div>
        <DataTable
          keyField="_id"
          emptyTitle="No IPD admissions yet"
          columns={[
            { key: 'patient', label: t('common.patient'), render: r => patientById[r.patientId]?.name || '—' },
            { key: 'admissionNo', label: t('ipd.admissionNo'), render: r => <span className="font-mono text-xs">{r.admissionNo}</span> },
            { key: 'bed', label: t('ipd.bed'), render: r => bedLabel(r) },
            { key: 'admissionDate', label: t('ipd.admissionDate'), render: r => formatDate(r.admissionDateTime) },
            { key: 'diagnosis', label: t('ipd.diagnosis'), render: r => r.diagnosis || '—' },
            { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
          ]}
          rows={[...admissions].sort((a, b) => new Date(b.admissionDateTime) - new Date(a.admissionDateTime))}
          onRowClick={r => navigate(`/nursing/ipd/${r._id}`)}
        />
      </div>
      <AdmitPatientModal open={admitOpen} onClose={() => setAdmitOpen(false)} onAdmitted={load} />
    </Layout>
  )
}
