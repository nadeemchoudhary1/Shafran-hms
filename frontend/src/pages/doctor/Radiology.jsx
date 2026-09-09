import React, { useCallback, useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import * as radiologyService from '../../api/radiologyService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate } from '../../utils/dates.js'

// Step 16 production-acceptance audit — this page was still reading the
// mock demo store (state.radiologyOrders filtered by currentUser.id,
// which never matches a real Mongo id, so it always rendered empty in
// production). listRadiologyRequests() auto-scopes to the caller's own
// requests server-side for a doctor-role caller. Read-only summary —
// the per-request workflow route (/radiology/requests/:id) is
// role-gated to `radiology` only, so no row click/detail here.
export default function DoctorRadiology() {
  const { t } = useTranslation()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [requests, setRequests] = useState([])
  const [patientById, setPatientById] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { items } = await radiologyService.listRadiologyRequests({ limit: 100 })
      setRequests(items)
      const uniqueIds = [...new Set(items.map(r => r.patientId))]
      const patients = await Promise.all(uniqueIds.map(pid => patientService.getPatient(pid).catch(() => null)))
      setPatientById(Object.fromEntries(uniqueIds.map((pid, i) => [pid, patients[i]])))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const rows = [...requests].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  if (loading) return <Layout title={t('nav.radiology')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('nav.radiology')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('common.retry')}</Button>
      </Layout>
    )
  }

  return (
    <Layout title={t('nav.radiology')}>
      <DataTable
        keyField="_id"
        emptyTitle="No radiology requests yet"
        columns={[
          { key: 'patient', label: t('common.patient'), render: r => patientById[r.patientId]?.name || '—' },
          { key: 'mrn', label: t('common.mrn'), render: r => <span className="font-mono text-xs">{patientById[r.patientId]?.mrn || '—'}</span> },
          { key: 'studyName', label: t('radiology.studyType'), render: r => r.studyName || '—' },
          { key: 'date', label: t('common.date'), render: r => formatDate(r.createdAt) },
          { key: 'priority', label: t('common.priority') },
          { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
        ]}
        rows={rows}
      />
    </Layout>
  )
}
