import React, { useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import { Select } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { formatDateTime } from '../../utils/dates.js'

export default function AdminAudit() {
  const { state } = useActions()
  const [q, setQ] = useState('')
  const [entity, setEntity] = useState('')

  const entities = [...new Set(state.auditLogs.map(a => a.entity))]

  const filtered = [...state.auditLogs]
    .filter(a => !entity || a.entity === entity)
    .filter(a => !q.trim() || a.action.toLowerCase().includes(q.toLowerCase()) || a.by.toLowerCase().includes(q.toLowerCase()) || a.entityId.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => new Date(b.at) - new Date(a.at))

  return (
    <Layout title="Audit Trail">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2 items-end">
          <SearchInput value={q} onChange={setQ} placeholder="Search action, user or ID…" />
          <Select value={entity} onChange={e => setEntity(e.target.value)} className="!w-48">
            <option value="">All record types</option>
            {entities.map(e => <option key={e}>{e}</option>)}
          </Select>
        </div>
        <DataTable
          emptyTitle="No audit records"
          columns={[
            { key: 'action', label: 'Action' },
            { key: 'entity', label: 'Record Type' },
            { key: 'entityId', label: 'Record ID', render: r => <span className="font-mono text-xs">{r.entityId}</span> },
            { key: 'by', label: 'Performed By' },
            { key: 'byRole', label: 'Role' },
            { key: 'at', label: 'Timestamp', render: r => <span className="font-mono text-xs">{formatDateTime(r.at)}</span> },
          ]}
          rows={filtered}
        />
      </div>
    </Layout>
  )
}
