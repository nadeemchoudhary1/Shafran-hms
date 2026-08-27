import React, { useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import StatCard from '../../components/StatCard.jsx'
import Badge from '../../components/Badge.jsx'
import Tabs from '../../components/Tabs.jsx'
import AddHospitalItemModal from '../../components/AddHospitalItemModal.jsx'
import HospitalInventoryMovementModal from '../../components/HospitalInventoryMovementModal.jsx'
import { Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { hospitalInventoryStatus } from '../../demo/data/hospitalInventory.js'
import { staffName } from '../../utils/visits.js'
import { formatDate, formatDateTime } from '../../utils/dates.js'

// Admin → Hospital Inventory (general assets) — deliberately separate from
// Pharmacy Medicine Inventory. See blueprint §4.
export default function AdminHospitalInventory() {
  const { state } = useActions()
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [tab, setTab] = useState('items')
  const [addOpen, setAddOpen] = useState(false)
  const [movingItem, setMovingItem] = useState(null)

  const withStatus = state.hospitalInventory.map(i => ({ ...i, computedStatus: hospitalInventoryStatus(i) }))
  const totalItems = withStatus.reduce((sum, i) => sum + i.quantity, 0)
  const available = withStatus.reduce((sum, i) => sum + i.available, 0)
  const inUse = withStatus.reduce((sum, i) => sum + i.inUse, 0)
  const damaged = withStatus.reduce((sum, i) => sum + i.damaged, 0)
  const underMaintenance = withStatus.reduce((sum, i) => sum + i.underMaintenance, 0)
  const lowStock = withStatus.filter(i => i.computedStatus === 'Low Stock').length
  const recentlyAdded = [...withStatus].sort((a, b) => new Date(b.lastUpdated) - new Date(a.lastUpdated)).slice(0, 5)

  const filtered = withStatus.filter(i => !q.trim() || i.name.toLowerCase().includes(q.toLowerCase()) || i.category.toLowerCase().includes(q.toLowerCase()))
  const transactions = [...state.hospitalInventoryTransactions].sort((a, b) => new Date(b.at) - new Date(a.at))

  return (
    <Layout title={t('inventory.title')}>
      <div className="flex flex-col gap-5">
        <p className="text-xs text-muted bg-base/60 border border-borderc rounded-lg px-3 py-2">{t('inventory.separateNotice')}</p>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard label={t('inventory.totalItems')} value={totalItems} />
          <StatCard label={t('inventory.available')} value={available} tone="success" />
          <StatCard label={t('inventory.inUse')} value={inUse} tone="brand" />
          <StatCard label={t('inventory.damaged')} value={damaged} tone={damaged ? 'danger' : 'ink'} />
          <StatCard label={t('inventory.underMaintenance')} value={underMaintenance} tone={underMaintenance ? 'warning' : 'ink'} />
          <StatCard label={t('inventory.lowStock')} value={lowStock} tone={lowStock ? 'warning' : 'ink'} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Search item or category…" />
          <Button onClick={() => setAddOpen(true)}>{t('inventory.addItem')}</Button>
        </div>

        <Tabs
          tabs={[
            { key: 'items', label: t('nav.hospitalInventory'), count: withStatus.length },
            { key: 'recent', label: t('inventory.recentlyAdded'), count: recentlyAdded.length },
            { key: 'history', label: t('inventory.movementHistory'), count: transactions.length },
          ]}
          active={tab} onChange={setTab}
        />

        {tab === 'items' && (
          <DataTable
            emptyTitle="No inventory items"
            columns={[
              { key: 'name', label: t('inventory.itemName') },
              { key: 'category', label: t('common.category') },
              { key: 'quantity', label: t('common.quantity') },
              { key: 'available', label: t('inventory.available') },
              { key: 'inUse', label: t('inventory.inUse') },
              { key: 'location', label: t('common.location') },
              { key: 'condition', label: t('common.condition') },
              { key: 'status', label: t('common.status'), render: r => <Badge status={r.computedStatus} /> },
              { key: 'lastUpdated', label: t('common.lastUpdated'), render: r => formatDate(r.lastUpdated) },
              { key: 'actions', label: t('common.actions'), render: r => <Button variant="ghost" className="!px-2 !py-1 text-xs" onClick={() => setMovingItem(r)}>{t('common.edit')}</Button> },
            ]}
            rows={filtered}
          />
        )}

        {tab === 'recent' && (
          <DataTable
            emptyTitle="No recent items"
            columns={[
              { key: 'name', label: t('inventory.itemName') },
              { key: 'category', label: t('common.category') },
              { key: 'quantity', label: t('common.quantity') },
              { key: 'lastUpdated', label: t('common.lastUpdated'), render: r => formatDateTime(r.lastUpdated) },
            ]}
            rows={recentlyAdded}
          />
        )}

        {tab === 'history' && (
          <DataTable
            emptyTitle="No inventory movements yet"
            columns={[
              { key: 'at', label: 'Date/Time', render: r => <span className="font-mono text-xs">{formatDateTime(r.at)}</span> },
              { key: 'item', label: t('inventory.itemName') },
              { key: 'type', label: t('inventory.transactionType') },
              { key: 'quantity', label: t('common.quantity') },
              { key: 'location', label: t('common.location') },
              { key: 'department', label: t('common.department') },
              { key: 'performedBy', label: t('common.performedBy'), render: r => staffName(state, r.performedBy) },
            ]}
            rows={transactions}
          />
        )}
      </div>

      <AddHospitalItemModal open={addOpen} onClose={() => setAddOpen(false)} />
      <HospitalInventoryMovementModal open={!!movingItem} onClose={() => setMovingItem(null)} item={movingItem} />
    </Layout>
  )
}
