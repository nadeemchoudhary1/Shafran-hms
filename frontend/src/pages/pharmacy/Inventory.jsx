import React, { useCallback, useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import Tabs from '../../components/Tabs.jsx'
import AddStockModal from '../../components/AddStockModal.jsx'
import { Button } from '../../components/FormField.jsx'
import * as pharmacyService from '../../api/pharmacyService.js'
import { getErrorMessage } from '../../api/errors.js'
import { formatDate, formatDateTime } from '../../utils/dates.js'

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'Low Stock', label: 'Low Stock' },
  { key: 'Near Expiry', label: 'Near Expiry' },
  { key: 'Expired', label: 'Expired' },
  { key: 'history', label: 'Transaction History' },
]

// Step 14E — real backend data only. Stock status
// (Normal/Low Stock/Near Expiry/Expired) is always the backend's own
// `batch.stockStatus` (computeBatchStockStatus), never recomputed here.
// Batches don't embed the medicine name — resolved per unique
// medicineId on the fetched (bounded, limit 100) page via GET
// /pharmacy/medicines/:id, same pattern as Lab/Radiology's staff pages.
export default function PharmacyInventory() {
  const [q, setQ] = useState('')
  const [tab, setTab] = useState('all')
  const [addOpen, setAddOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [batches, setBatches] = useState([])
  const [transactions, setTransactions] = useState([])
  const [medicineById, setMedicineById] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [batchResult, txResult] = await Promise.all([
        pharmacyService.listBatches({ limit: 100 }),
        pharmacyService.listTransactions({ limit: 100 }),
      ])
      setBatches(batchResult.items)
      setTransactions(txResult.items)
      const uniqueIds = [...new Set([...batchResult.items.map(b => b.medicineId), ...txResult.items.map(t => t.medicineId)])]
      const medicines = await Promise.all(uniqueIds.map(mid => pharmacyService.getMedicine(mid).catch(() => null)))
      setMedicineById(Object.fromEntries(uniqueIds.map((mid, i) => [mid, medicines[i]])))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) return <Layout title="Inventory"><p className="text-sm text-muted">Loading…</p></Layout>
  if (error) {
    return (
      <Layout title="Inventory">
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>Retry</Button>
      </Layout>
    )
  }

  const term = q.trim().toLowerCase()
  const filtered = batches
    .filter(b => tab === 'all' || tab === 'history' || b.stockStatus === tab)
    .filter(b => {
      if (!term) return true
      const m = medicineById[b.medicineId]
      return m?.name?.toLowerCase().includes(term) || m?.genericName?.toLowerCase().includes(term)
    })

  const counts = {
    all: batches.length,
    'Low Stock': batches.filter(b => b.stockStatus === 'Low Stock').length,
    'Near Expiry': batches.filter(b => b.stockStatus === 'Near Expiry').length,
    Expired: batches.filter(b => b.stockStatus === 'Expired').length,
    history: transactions.length,
  }
  const tabsWithCounts = TABS.map(t => ({ ...t, count: counts[t.key] }))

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
            keyField="_id"
            emptyTitle="No inventory transactions yet"
            columns={[
              { key: 'createdAt', label: 'Date/Time', render: r => <span className="font-mono text-xs">{formatDateTime(r.createdAt)}</span> },
              { key: 'medicine', label: 'Medicine', render: r => medicineById[r.medicineId]?.name || '—' },
              { key: 'type', label: 'Transaction Type', render: r => r.transactionType },
              { key: 'quantity', label: 'Quantity', render: r => <span className={r.quantity < 0 ? 'text-danger' : 'text-success'}>{r.quantity > 0 ? `+${r.quantity}` : r.quantity}</span> },
              { key: 'previousStock', label: 'Previous Stock' },
              { key: 'newStock', label: 'New Stock' },
              { key: 'reason', label: 'Reason', render: r => r.reason || '—' },
            ]}
            rows={[...transactions].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))}
          />
        ) : (
          <DataTable
            keyField="_id"
            emptyTitle="No inventory items"
            columns={[
              { key: 'medicine', label: 'Medicine Name', render: r => medicineById[r.medicineId]?.name || '—' },
              { key: 'generic', label: 'Generic Name', render: r => medicineById[r.medicineId]?.genericName || '—' },
              { key: 'batchNumber', label: 'Batch Number', render: r => <span className="font-mono text-xs">{r.batchNumber}</span> },
              { key: 'expiryDate', label: 'Expiry Date', render: r => formatDate(r.expiryDate) },
              { key: 'supplier', label: 'Supplier', render: r => r.supplier || '—' },
              { key: 'purchasePrice', label: 'Purchase Price', render: r => `$${Number(r.purchasePrice || 0).toFixed(2)}` },
              { key: 'issuePrice', label: 'Issue/Selling Price', render: r => `$${Number(r.issuePrice || 0).toFixed(2)}` },
              { key: 'remainingQuantity', label: 'Current Quantity' },
              { key: 'minStock', label: 'Minimum Stock' },
              { key: 'status', label: 'Status', render: r => <Badge status={r.stockStatus} /> },
              { key: 'updatedAt', label: 'Last Updated', render: r => formatDate(r.updatedAt) },
            ]}
            rows={filtered}
          />
        )}
      </div>

      <AddStockModal open={addOpen} onClose={() => setAddOpen(false)} onAdded={load} />
    </Layout>
  )
}
