import React, { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import Tabs from '../../components/Tabs.jsx'
import AddStockModal from '../../components/AddStockModal.jsx'
import { Button } from '../../components/FormField.jsx'
import RefreshButton from '../../components/RefreshButton.jsx'
import * as pharmacyService from '../../api/pharmacyService.js'
import { getErrorMessage } from '../../api/errors.js'
import { formatDate, formatDateTime } from '../../utils/dates.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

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
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  // Tab lives in the URL (?tab=) so it survives a hard reload, per the
  // session-UX requirement that page progress (selected tab) isn't lost
  // on F5 — mirrors the /doctor/patients/:id?tab= pattern.
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') || 'all'
  const setTab = useCallback(nextTab => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      if (nextTab === 'all') next.delete('tab')
      else next.set('tab', nextTab)
      return next
    }, { replace: true })
  }, [setSearchParams])
  const [addOpen, setAddOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [batches, setBatches] = useState([])
  const [transactions, setTransactions] = useState([])
  const [medicineById, setMedicineById] = useState({})

  // Exactly what this page shows — inventory batches + transaction
  // history (+ the medicine names they reference). Shared by the initial
  // mount and the manual Refresh button.
  const fetchDashboardData = useCallback(async () => {
    const [batchResult, txResult] = await Promise.allSettled([
      pharmacyService.listBatches({ limit: 100 }),
      pharmacyService.listTransactions({ limit: 100 }),
    ])
    const batchItems = batchResult.status === 'fulfilled' ? batchResult.value.items : []
    const txItems = txResult.status === 'fulfilled' ? txResult.value.items : []
    if (batchResult.status === 'fulfilled') setBatches(batchItems)
    if (txResult.status === 'fulfilled') setTransactions(txItems)
    const uniqueIds = [...new Set([...batchItems.map(b => b.medicineId), ...txItems.map(t => t.medicineId)])]
    if (uniqueIds.length) {
      const medicines = await Promise.all(uniqueIds.map(mid => pharmacyService.getMedicine(mid).catch(() => null)))
      setMedicineById(prev => ({ ...prev, ...Object.fromEntries(uniqueIds.map((mid, i) => [mid, medicines[i]])) }))
    }
    const failed = [batchResult, txResult].find(r => r.status === 'rejected')
    if (failed) throw failed.reason
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      await fetchDashboardData()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [fetchDashboardData])

  useEffect(() => { load() }, [load])

  if (loading) return <Layout title={t('pageTitles.inventory')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('pageTitles.inventory')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('common.retry')}</Button>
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
    <Layout title={t('pageTitles.inventory')}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Search medicine…" />
          <div className="flex items-center gap-2">
            <RefreshButton onRefresh={fetchDashboardData} />
            <Button onClick={() => setAddOpen(true)}>+ Add Medicine Stock</Button>
          </div>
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
