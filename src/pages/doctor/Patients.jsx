import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import { useActions } from '../../demo/store/actions.js'

export default function DoctorPatients() {
  const { state } = useActions()
  const navigate = useNavigate()
  const [q, setQ] = useState('')

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return state.patients
    return state.patients.filter(p => p.name.toLowerCase().includes(term) || p.id.toLowerCase().includes(term))
  }, [state.patients, q])

  return (
    <Layout title="Patients">
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by name or MRN…" />
        <DataTable
          emptyTitle="No patients found"
          columns={[
            { key: 'id', label: 'MRN', render: r => <span className="font-mono">{r.id}</span> },
            { key: 'name', label: 'Name' },
            { key: 'age', label: 'Age' },
            { key: 'department', label: 'Department' },
          ]}
          rows={filtered}
          onRowClick={r => navigate(`/doctor/patients/${r.id}`)}
        />
      </div>
    </Layout>
  )
}
