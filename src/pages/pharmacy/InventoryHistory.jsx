import React from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { staffName } from '../../utils/visits.js'
import { formatDateTime } from '../../utils/dates.js'

// Dedicated nav entry for the same transaction ledger also viewable as a tab
// inside Inventory.jsx — see blueprint §7/§24.
export default function PharmacyInventoryHistory() {
  const { state } = useActions()
  const { t } = useTranslation()

  const transactions = [...state.inventoryTransactions].sort((a, b) => new Date(b.at) - new Date(a.at))

  return (
    <Layout title={t('nav.inventoryHistory')}>
      <DataTable
        emptyTitle="No inventory transactions yet"
        columns={[
          { key: 'at', label: 'Date/Time', render: r => <span className="font-mono text-xs">{formatDateTime(r.at)}</span> },
          { key: 'medicine', label: 'Medicine' },
          { key: 'batch', label: 'Batch', render: r => <span className="font-mono text-xs">{r.batch}</span> },
          { key: 'type', label: t('inventory.transactionType') },
          { key: 'quantity', label: t('common.quantity'), render: r => <span className={r.quantity < 0 ? 'text-danger' : 'text-success'}>{r.quantity > 0 ? `+${r.quantity}` : r.quantity}</span> },
          { key: 'previousStock', label: 'Previous Stock' },
          { key: 'newStock', label: 'New Stock' },
          { key: 'performedBy', label: t('common.performedBy'), render: r => staffName(state, r.performedBy) },
          { key: 'patientId', label: 'Related Patient', render: r => r.patientId ? state.patients.find(p => p.id === r.patientId)?.name || r.patientId : '—' },
        ]}
        rows={transactions}
      />
    </Layout>
  )
}
