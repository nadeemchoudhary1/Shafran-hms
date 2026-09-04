import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import * as patientService from '../../api/patientService.js'
import * as ipdService from '../../api/ipdService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Step 14F — real backend data only, server-side search (mirrors
// reception/doctor/lab's already-integrated patient search pages). The
// nursing role's patient projection is minimal (mrn/name/gender/dob/
// age/phone/status only — no departmentCode), so that column is
// genuinely unavailable here, not merely hidden.
export default function NursingPatients() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [items, setItems] = useState([])
  const [admissionByPatientId, setAdmissionByPatientId] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    const timer = setTimeout(async () => {
      try {
        const [patientResult, admissionResult] = await Promise.all([
          patientService.listPatients({ q: q.trim() || undefined, limit: 20 }),
          ipdService.listAdmissions({ status: 'Active', limit: 100 }),
        ])
        if (cancelled) return
        setItems(patientResult.items)
        setAdmissionByPatientId(Object.fromEntries(admissionResult.items.map(a => [a.patientId, a])))
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, q ? 300 : 0)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [q, refreshKey])

  return (
    <Layout title={t('nav.patients')}>
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by name or MRN…" />

        {error ? (
          <div className="bg-danger-tint border border-danger/25 rounded-xl p-5 text-sm text-danger flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" onClick={() => setRefreshKey(k => k + 1)}>{t('portal.retry')}</Button>
          </div>
        ) : loading ? (
          <div className="bg-surface border border-borderc rounded-xl p-10 text-center text-sm text-muted">{t('common.loading')}</div>
        ) : (
          <DataTable
            keyField="_id"
            emptyTitle="No patients found"
            columns={[
              { key: 'mrn', label: t('common.mrn'), render: r => <span className="font-mono text-xs">{r.mrn}</span> },
              { key: 'name', label: t('common.name') },
              { key: 'age', label: t('common.age'), render: r => r.age ?? '—' },
              { key: 'status', label: t('ipd.title'), render: r => admissionByPatientId[r._id] ? <Badge status="Admitted" /> : <span className="text-muted text-sm">OPD</span> },
            ]}
            rows={items}
            onRowClick={r => { const adm = admissionByPatientId[r._id]; if (adm) navigate(`/nursing/ipd/${adm._id}`) }}
          />
        )}
      </div>
    </Layout>
  )
}
