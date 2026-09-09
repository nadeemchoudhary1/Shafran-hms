import React, { useCallback, useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import * as prescriptionService from '../../api/prescriptionService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate } from '../../utils/dates.js'

// Step 16 production-acceptance audit — this page was still reading the
// mock demo store (state.prescriptions filtered by currentUser.id,
// which never matches a real Mongo id, so it always rendered empty in
// production). listPrescriptions() auto-scopes to the caller's own
// prescriptions server-side for a doctor-role caller. Read-only summary
// — the per-prescription workflow route (/pharmacy/prescriptions/:id)
// is role-gated to `pharmacist` only, so no row click/detail here.
export default function DoctorPrescriptions() {
  const { t } = useTranslation()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [prescriptions, setPrescriptions] = useState([])
  const [patientById, setPatientById] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { items } = await prescriptionService.listPrescriptions({ limit: 100 })
      setPrescriptions(items)
      const uniqueIds = [...new Set(items.map(p => p.patientId))]
      const patients = await Promise.all(uniqueIds.map(pid => patientService.getPatient(pid).catch(() => null)))
      setPatientById(Object.fromEntries(uniqueIds.map((pid, i) => [pid, patients[i]])))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const rows = [...prescriptions].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  if (loading) return <Layout title={t('nav.prescriptions')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('nav.prescriptions')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('common.retry')}</Button>
      </Layout>
    )
  }

  return (
    <Layout title={t('nav.prescriptions')}>
      <DataTable
        keyField="_id"
        emptyTitle="No prescriptions yet"
        columns={[
          { key: 'patient', label: t('common.patient'), render: r => patientById[r.patientId]?.name || '—' },
          { key: 'mrn', label: t('common.mrn'), render: r => <span className="font-mono text-xs">{patientById[r.patientId]?.mrn || '—'}</span> },
          { key: 'medicines', label: t('nav.medicines'), render: r => r.items.map(i => i.name).join(', ') },
          { key: 'date', label: t('common.date'), render: r => formatDate(r.createdAt) },
          { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
        ]}
        rows={rows}
      />
    </Layout>
  )
}
