import React, { useCallback, useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import StatCard from '../../components/StatCard.jsx'
import Badge from '../../components/Badge.jsx'
import Tabs from '../../components/Tabs.jsx'
import AddHospitalItemModal from '../../components/AddHospitalItemModal.jsx'
import HospitalInventoryMovementModal from '../../components/HospitalInventoryMovementModal.jsx'
import { Button } from '../../components/FormField.jsx'
import * as hospitalInventoryService from '../../api/hospitalInventoryService.js'
import * as userService from '../../api/userService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate, formatDateTime } from '../../utils/dates.js'

// Admin → Hospital Inventory (general assets) — real backend data only
// (Step 14H), deliberately separate from Pharmacy Medicine Inventory
// (Step 8/14E): different backend module, different models, different
// routes, nothing shared. `item.status` and every quantity bucket are
// always the backend's own already-computed values (deriveStatus in
// hospitalInventoryStatus.js) — never recalculated here. Summary counts
// (total/low-stock) come from the real GET /hospital-inventory/summary
// aggregation, not a sum over a full client-side fetch.
export default function AdminHospitalInventory() {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [tab, setTab] = useState('items')
  const [addOpen, setAddOpen] = useState(false)
  const [movingItem, setMovingItem] = useState(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [summary, setSummary] = useState(null)
  const [items, setItems] = useState([])
  const [transactions, setTransactions] = useState([])
  const [itemById, setItemById] = useState({})
  const [userById, setUserById] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [summaryResult, itemResult, txResult] = await Promise.all([
        hospitalInventoryService.getSummary(),
        hospitalInventoryService.listItems({ q: q.trim() || undefined, limit: 200 }),
        hospitalInventoryService.listTransactions({ limit: 100 }),
      ])
      setSummary(summaryResult)
      setItems(itemResult.items)
      setTransactions(txResult.items)
      setItemById(Object.fromEntries(itemResult.items.map(i => [i._id, i])))
      const uniqueUserIds = [...new Set(txResult.items.map(tx => tx.performedBy))]
      const users = await Promise.all(uniqueUserIds.map(uid => userService.getUser(uid).catch(() => null)))
      setUserById(Object.fromEntries(uniqueUserIds.map((uid, i) => [uid, users[i]])))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  useEffect(() => {
    const timer = setTimeout(load, q ? 300 : 0)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  if (loading && !summary) return <Layout title={t('inventory.title')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('inventory.title')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </Layout>
    )
  }

  const recentlyAdded = [...items].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5)

  return (
    <Layout title={t('inventory.title')}>
      <div className="flex flex-col gap-5">
        <p className="text-xs text-muted bg-base/60 border border-borderc rounded-lg px-3 py-2">{t('inventory.separateNotice')}</p>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard label={t('inventory.totalItems')} value={summary?.totalItems ?? 0} />
          <StatCard label={t('inventory.available')} value={summary?.byStatus?.Available || 0} tone="success" />
          <StatCard label={t('status.assigned')} value={summary?.byStatus?.Assigned || 0} tone="brand" />
          <StatCard label={t('inventory.damaged')} value={summary?.byStatus?.Damaged || 0} tone={summary?.byStatus?.Damaged ? 'danger' : 'ink'} />
          <StatCard label={t('inventory.underMaintenance')} value={summary?.byStatus?.Maintenance || 0} tone={summary?.byStatus?.Maintenance ? 'warning' : 'ink'} />
          <StatCard label={t('inventory.lowStock')} value={summary?.lowStockItems ?? 0} tone={summary?.lowStockItems ? 'warning' : 'ink'} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Search item, code or category…" />
          <Button onClick={() => setAddOpen(true)}>{t('inventory.addItem')}</Button>
        </div>

        <Tabs
          tabs={[
            { key: 'items', label: t('nav.hospitalInventory'), count: items.length },
            { key: 'recent', label: t('inventory.recentlyAdded'), count: recentlyAdded.length },
            { key: 'history', label: t('inventory.movementHistory'), count: transactions.length },
          ]}
          active={tab} onChange={setTab}
        />

        {loading ? (
          <div className="bg-surface border border-borderc rounded-xl p-10 text-center text-sm text-muted">{t('common.loading')}</div>
        ) : tab === 'items' ? (
          <DataTable
            keyField="_id"
            emptyTitle="No inventory items"
            columns={[
              { key: 'itemName', label: t('inventory.itemName') },
              { key: 'itemCode', label: 'Code', render: r => <span className="font-mono text-xs">{r.itemCode}</span> },
              { key: 'category', label: t('common.category'), render: r => r.category || '—' },
              { key: 'quantity', label: t('common.quantity') },
              { key: 'available', label: t('inventory.available'), render: r => r.availableQuantity },
              { key: 'inUse', label: t('inventory.inUse'), render: r => r.assignedQuantity },
              { key: 'location', label: t('common.location'), render: r => r.location || '—' },
              { key: 'condition', label: t('common.condition') },
              { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
              { key: 'lastUpdated', label: t('common.lastUpdated'), render: r => formatDate(r.updatedAt) },
              { key: 'actions', label: t('common.actions'), render: r => <Button variant="ghost" className="!px-2 !py-1 text-xs" onClick={() => setMovingItem(r)}>{t('common.edit')}</Button> },
            ]}
            rows={items}
          />
        ) : tab === 'recent' ? (
          <DataTable
            keyField="_id"
            emptyTitle="No recent items"
            columns={[
              { key: 'itemName', label: t('inventory.itemName') },
              { key: 'category', label: t('common.category'), render: r => r.category || '—' },
              { key: 'quantity', label: t('common.quantity') },
              { key: 'lastUpdated', label: t('common.lastUpdated'), render: r => formatDateTime(r.createdAt) },
            ]}
            rows={recentlyAdded}
          />
        ) : (
          <DataTable
            keyField="_id"
            emptyTitle="No inventory movements yet"
            columns={[
              { key: 'timestamp', label: 'Date/Time', render: r => <span className="font-mono text-xs">{formatDateTime(r.timestamp)}</span> },
              { key: 'item', label: t('inventory.itemName'), render: r => itemById[r.itemId]?.itemName || '—' },
              { key: 'type', label: t('inventory.transactionType'), render: r => r.transactionType },
              { key: 'quantity', label: t('common.quantity'), render: r => r.quantity ?? '—' },
              { key: 'location', label: t('common.location'), render: r => r.toLocation || r.fromLocation || '—' },
              { key: 'department', label: t('common.department'), render: r => r.toDepartment || r.fromDepartment || '—' },
              { key: 'reason', label: 'Reason', render: r => r.reason || '—' },
              { key: 'performedBy', label: t('common.performedBy'), render: r => userById[r.performedBy]?.name || '—' },
            ]}
            rows={transactions}
          />
        )}
      </div>

      <AddHospitalItemModal open={addOpen} onClose={() => setAddOpen(false)} onAdded={load} />
      <HospitalInventoryMovementModal open={!!movingItem} onClose={() => setMovingItem(null)} item={movingItem} onDone={load} />
    </Layout>
  )
}
