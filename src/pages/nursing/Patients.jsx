import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

export default function NursingPatients() {
  const { state } = useActions()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [q, setQ] = useState('')

  const filtered = state.patients.filter(p =>
    !q.trim() || p.name.toLowerCase().includes(q.toLowerCase()) || p.id.toLowerCase().includes(q.toLowerCase()))

  function admissionFor(patientId) {
    return state.ipdAdmissions.find(a => a.patientId === patientId && a.status === 'Admitted')
  }

  return (
    <Layout title={t('nav.patients')}>
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by name or MRN…" />
        <DataTable
          emptyTitle="No patients found"
          columns={[
            { key: 'id', label: t('common.mrn'), render: r => <span className="font-mono text-xs">{r.id}</span> },
            { key: 'name', label: t('common.name') },
            { key: 'age', label: t('common.age') },
            { key: 'department', label: t('common.department') },
            { key: 'status', label: t('ipd.title'), render: r => admissionFor(r.id) ? <Badge status="Admitted" /> : <span className="text-muted text-sm">OPD</span> },
          ]}
          rows={filtered}
          onRowClick={r => { const adm = admissionFor(r.id); if (adm) navigate(`/nursing/ipd/${adm.id}`) }}
        />
      </div>
    </Layout>
  )
}
