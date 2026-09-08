import React, { useCallback, useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import { Button } from '../../components/FormField.jsx'
import * as pharmacyService from '../../api/pharmacyService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDateTime } from '../../utils/dates.js'

// Dedicated nav entry for the same transaction ledger also viewable as a
// tab inside Inventory.jsx — real backend data only (GET
// /pharmacy/inventory/transactions, one bounded page, limit 100).
export default function PharmacyInventoryHistory() {
  const { t } = useTranslation()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [medicineById, setMedicineById] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { items } = await pharmacyService.listTransactions({ limit: 100 })
      setTransactions(items)
      const uniqueIds = [...new Set(items.map(t => t.medicineId))]
      const medicines = await Promise.all(uniqueIds.map(mid => pharmacyService.getMedicine(mid).catch(() => null)))
      setMedicineById(Object.fromEntries(uniqueIds.map((mid, i) => [mid, medicines[i]])))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) return <Layout title={t('nav.inventoryHistory')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('nav.inventoryHistory')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </Layout>
    )
  }

  return (
    <Layout title={t('nav.inventoryHistory')}>
      <DataTable
        keyField="_id"
        emptyTitle="No inventory transactions yet"
        columns={[
          { key: 'createdAt', label: 'Date/Time', render: r => <span className="font-mono text-xs">{formatDateTime(r.createdAt)}</span> },
          { key: 'medicine', label: 'Medicine', render: r => medicineById[r.medicineId]?.name || '—' },
          { key: 'type', label: t('inventory.transactionType'), render: r => r.transactionType },
          { key: 'quantity', label: t('common.quantity'), render: r => <span className={r.quantity < 0 ? 'text-danger' : 'text-success'}>{r.quantity > 0 ? `+${r.quantity}` : r.quantity}</span> },
          { key: 'previousStock', label: 'Previous Stock' },
          { key: 'newStock', label: 'New Stock' },
          { key: 'reason', label: 'Reason', render: r => r.reason || '—' },
        ]}
        rows={[...transactions].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))}
      />
    </Layout>
  )
}
