import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import * as prescriptionService from '../../api/prescriptionService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Restricted, medication-focused patient list — real backend data only,
// built from the same bounded prescriptions page as PrescriptionsList.jsx
// (never a full hospital patient fetch). The old mock version also
// showed an "Appointment" column — dropped here: the pharmacist role
// holds no `appointments.view` permission at all (confirmed in
// permissionCatalog.js), so that data is genuinely unavailable to this
// role, not merely hidden by this page.
export default function PharmacyPatients() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [rows, setRows] = useState([])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { items } = await prescriptionService.listPrescriptions({ limit: 100 })
      const visible = items.filter(r => r.status !== 'Draft')
      const byPatient = new Map()
      for (const rx of visible) {
        const existing = byPatient.get(rx.patientId)
        if (!existing || new Date(rx.prescribedAt) > new Date(existing.prescribedAt)) byPatient.set(rx.patientId, rx)
      }
      const uniqueIds = [...byPatient.keys()]
      const patients = await Promise.all(uniqueIds.map(pid => patientService.getPatient(pid).catch(() => null)))
      setRows(uniqueIds.map((pid, i) => ({ patient: patients[i], latestRx: byPatient.get(pid) })).filter(r => r.patient))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const term = q.trim().toLowerCase()
  const filtered = rows.filter(r => !term || r.patient.name.toLowerCase().includes(term) || r.patient.mrn.toLowerCase().includes(term))

  return (
    <Layout title={t('pageTitles.patients')}>
      <div className="flex flex-col gap-4">
        <p className="text-xs text-muted bg-base/60 border border-borderc rounded-lg px-3 py-2">
          Restricted view — medication-relevant information only. Doctor notes, unrelated history and hospital-wide admin data are not shown here.
        </p>
        <SearchInput value={q} onChange={setQ} placeholder="Search by name or MRN…" />

        {error ? (
          <div className="bg-danger-tint border border-danger/25 rounded-xl p-5 text-sm text-danger flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" onClick={load}>{t('common.retry')}</Button>
          </div>
        ) : loading ? (
          <div className="bg-surface border border-borderc rounded-xl p-10 text-center text-sm text-muted">Loading patients…</div>
        ) : (
          <DataTable
            keyField="_id"
            emptyTitle="No patients found"
            columns={[
              { key: 'mrn', label: 'MRN', render: r => <span className="font-mono text-xs">{r.patient.mrn}</span> },
              { key: 'name', label: 'Patient', render: r => r.patient.name },
              { key: 'age', label: 'Age', render: r => r.patient.age ?? '—' },
              { key: 'medicines', label: 'Medicines', render: r => r.latestRx.items.map(i => i.name).join(', ') },
              { key: 'status', label: 'Medication Status', render: r => <Badge status={r.latestRx.status} /> },
            ]}
            rows={filtered.map(r => ({ ...r, _id: r.patient._id }))}
            onRowClick={r => navigate(`/pharmacy/prescriptions/${r.latestRx._id}`)}
          />
        )}
      </div>
    </Layout>
  )
}
