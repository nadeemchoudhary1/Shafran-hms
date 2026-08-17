import React, { useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { inventoryStatus } from '../../demo/data/inventory.js'
import { todayISO, formatDate } from '../../utils/dates.js'

export default function PharmacyInventory() {
  const { state } = useActions()
  const [q, setQ] = useState('')
  const today = todayISO()

  const withStatus = state.inventory.map(i => ({ ...i, computedStatus: inventoryStatus(i, today) }))
  const filtered = withStatus.filter(i => !q.trim() || i.medicine.toLowerCase().includes(q.toLowerCase()) || i.generic.toLowerCase().includes(q.toLowerCase()))

  return (
    <Layout title="Inventory">
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search medicine…" />
        <DataTable
          emptyTitle="No inventory items"
          columns={[
            { key: 'medicine', label: 'Medicine' },
            { key: 'generic', label: 'Generic' },
            { key: 'batch', label: 'Batch', render: r => <span className="font-mono text-xs">{r.batch}</span> },
            { key: 'expiry', label: 'Expiry', render: r => formatDate(r.expiry) },
            { key: 'stock', label: 'Current Stock', render: r => r.stock },
            { key: 'minStock', label: 'Minimum Stock', render: r => r.minStock },
            { key: 'status', label: 'Status', render: r => <Badge status={r.computedStatus} /> },
          ]}
          rows={filtered}
        />
      </div>
    </Layout>
  )
}
