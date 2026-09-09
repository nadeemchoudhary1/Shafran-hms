import React, { useCallback, useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import * as labService from '../../api/labService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Restricted, lab-relevant patient list — real backend data only. Built
// from the same bounded lab-orders page as OrdersList.jsx/Dashboard.jsx
// (never a full hospital patient fetch): only patients with at least one
// lab order in that page appear here.
export default function LabPatients() {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [rows, setRows] = useState([])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { items } = await labService.listLabOrders({ limit: 100 })
      const byPatient = new Map()
      for (const o of items) {
        const existing = byPatient.get(o.patientId)
        if (!existing || new Date(o.orderedAt) > new Date(existing.orderedAt)) byPatient.set(o.patientId, o)
      }
      const uniqueIds = [...byPatient.keys()]
      const patients = await Promise.all(uniqueIds.map(pid => patientService.getPatient(pid).catch(() => null)))
      setRows(uniqueIds.map((pid, i) => ({ patient: patients[i], latestOrder: byPatient.get(pid) })).filter(r => r.patient))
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
    <Layout title={t('nav.patients')}>
      <div className="flex flex-col gap-4">
        <p className="text-xs text-muted bg-base/60 border border-borderc rounded-lg px-3 py-2">
          Restricted view — only patients with laboratory activity are shown here.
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
              { key: 'mrn', label: t('common.mrn'), render: r => <span className="font-mono text-xs">{r.patient.mrn}</span> },
              { key: 'name', label: t('common.name'), render: r => r.patient.name },
              { key: 'age', label: t('common.age'), render: r => r.patient.age ?? '—' },
              { key: 'test', label: 'Latest Test', render: r => r.latestOrder.tests.map(t => t.name).join(', ') },
              { key: 'status', label: t('common.status'), render: r => <Badge status={r.latestOrder.status} /> },
            ]}
            rows={filtered.map(r => ({ ...r, _id: r.patient._id }))}
          />
        )}
      </div>
    </Layout>
  )
}
