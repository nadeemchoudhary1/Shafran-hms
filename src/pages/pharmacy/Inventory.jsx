import React, { useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import Tabs from '../../components/Tabs.jsx'
import AddStockModal from '../../components/AddStockModal.jsx'
import { Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { inventoryStatus } from '../../demo/data/inventory.js'
import { todayISO, formatDate, formatDateTime } from '../../utils/dates.js'
import { staffName } from '../../utils/visits.js'

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'Low Stock', label: 'Low Stock' },
  { key: 'Near Expiry', label: 'Near Expiry' },
  { key: 'Expired', label: 'Expired' },
  { key: 'history', label: 'Transaction History' },
]

export default function PharmacyInventory() {
  const { state } = useActions()
  const [q, setQ] = useState('')
  const [tab, setTab] = useState('all')
  const [addOpen, setAddOpen] = useState(false)
  const today = todayISO()

  const withStatus = state.inventory.map(i => ({ ...i, computedStatus: inventoryStatus(i, today) }))
  const filtered = withStatus
    .filter(i => tab === 'all' || tab === 'history' || i.computedStatus === tab)
    .filter(i => !q.trim() || i.medicine.toLowerCase().includes(q.toLowerCase()) || i.generic.toLowerCase().includes(q.toLowerCase()))

  const counts = {
    all: withStatus.length,
    'Low Stock': withStatus.filter(i => i.computedStatus === 'Low Stock').length,
    'Near Expiry': withStatus.filter(i => i.computedStatus === 'Near Expiry').length,
    Expired: withStatus.filter(i => i.computedStatus === 'Expired').length,
    history: state.inventoryTransactions.length,
  }
  const tabsWithCounts = TABS.map(t => ({ ...t, count: counts[t.key] }))

  const transactions = [...state.inventoryTransactions].sort((a, b) => new Date(b.at) - new Date(a.at))

  return (
    <Layout title="Inventory">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Search medicine…" />
          <Button onClick={() => setAddOpen(true)}>+ Add Medicine Stock</Button>
        </div>

        <Tabs tabs={tabsWithCounts} active={tab} onChange={setTab} />

        {tab === 'history' ? (
          <DataTable
            emptyTitle="No inventory transactions yet"
            columns={[
              { key: 'at', label: 'Date/Time', render: r => <span className="font-mono text-xs">{formatDateTime(r.at)}</span> },
              { key: 'medicine', label: 'Medicine' },
              { key: 'batch', label: 'Batch', render: r => <span className="font-mono text-xs">{r.batch}</span> },
              { key: 'type', label: 'Transaction Type' },
              { key: 'quantity', label: 'Quantity', render: r => <span className={r.quantity < 0 ? 'text-danger' : 'text-success'}>{r.quantity > 0 ? `+${r.quantity}` : r.quantity}</span> },
              { key: 'previousStock', label: 'Previous Stock' },
              { key: 'newStock', label: 'New Stock' },
              { key: 'performedBy', label: 'Performed By', render: r => staffName(state, r.performedBy) },
              { key: 'patientId', label: 'Related Patient', render: r => r.patientId ? state.patients.find(p => p.id === r.patientId)?.name || r.patientId : '—' },
            ]}
            rows={transactions}
          />
        ) : (
          <DataTable
            emptyTitle="No inventory items"
            columns={[
              { key: 'medicine', label: 'Medicine Name' },
              { key: 'generic', label: 'Generic Name' },
              { key: 'batch', label: 'Batch Number', render: r => <span className="font-mono text-xs">{r.batch}</span> },
              { key: 'expiry', label: 'Expiry Date', render: r => formatDate(r.expiry) },
              { key: 'supplier', label: 'Supplier' },
              { key: 'purchasePrice', label: 'Purchase Price', render: r => `$${Number(r.purchasePrice || 0).toFixed(2)}` },
              { key: 'sellingPrice', label: 'Issue/Selling Price', render: r => `$${Number(r.sellingPrice || 0).toFixed(2)}` },
              { key: 'stock', label: 'Current Quantity' },
              { key: 'minStock', label: 'Minimum Stock' },
              { key: 'status', label: 'Status', render: r => <Badge status={r.computedStatus} /> },
              { key: 'lastUpdated', label: 'Last Updated', render: r => r.lastUpdated ? formatDate(r.lastUpdated) : '—' },
            ]}
            rows={filtered}
          />
        )}
      </div>

      <AddStockModal open={addOpen} onClose={() => setAddOpen(false)} />
    </Layout>
  )
}
