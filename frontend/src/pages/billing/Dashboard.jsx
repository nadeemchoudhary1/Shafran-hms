import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BillingLayout from '../../components/BillingLayout.jsx'
import StatCard from '../../components/StatCard.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import CreateInvoiceModal from '../../components/CreateInvoiceModal.jsx'
import { Button } from '../../components/FormField.jsx'
import RefreshButton from '../../components/RefreshButton.jsx'
import * as billingService from '../../api/billingService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { todayISO, formatDate } from '../../utils/dates.js'

// Step 14G — real backend data only (one bounded page each, limit 100).
// Every monetary total shown here is either a backend-returned field
// (bill.totalMinor/balanceMinor, payment.amountMinor) or a plain sum of
// those already-authoritative values — never an independent frontend
// recalculation of tax/discount/total.
export default function BillingDashboard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [createOpen, setCreateOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [bills, setBills] = useState([])
  const [payments, setPayments] = useState([])
  const [patientById, setPatientById] = useState({})

  // Exactly what this dashboard shows — bills + payments (+ the patient
  // names they reference). Shared by the initial mount and the manual
  // Refresh button. allSettled (Part 7) — one failing endpoint must not
  // discard the other's otherwise-successful data; billing calculations
  // themselves are untouched, this only refetches the same
  // already-authoritative backend fields.
  const fetchDashboardData = useCallback(async () => {
    const [billResult, paymentResult] = await Promise.allSettled([
      billingService.listBills({ limit: 100 }),
      billingService.listPayments({ limit: 100 }),
    ])
    const billItems = billResult.status === 'fulfilled' ? billResult.value.items : []
    const paymentItems = paymentResult.status === 'fulfilled' ? paymentResult.value.items : []
    if (billResult.status === 'fulfilled') setBills(billItems)
    if (paymentResult.status === 'fulfilled') setPayments(paymentItems)
    const uniqueIds = [...new Set([...billItems.map(b => b.patientId), ...paymentItems.map(p => p.patientId)])]
    if (uniqueIds.length) {
      const patients = await Promise.all(uniqueIds.map(pid => patientService.getPatient(pid).catch(() => null)))
      setPatientById(prev => ({ ...prev, ...Object.fromEntries(uniqueIds.map((pid, i) => [pid, patients[i]])) }))
    }
    const failed = [billResult, paymentResult].find(r => r.status === 'rejected')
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

  if (loading) return <BillingLayout title={t('billing.title')}><p className="text-sm text-muted">{t('common.loading')}</p></BillingLayout>
  if (error) {
    return (
      <BillingLayout title={t('billing.title')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </BillingLayout>
    )
  }

  const today = todayISO()
  const todaysBills = bills.filter(b => b.billDate.slice(0, 10) === today)
  const pending = bills.filter(b => b.billStatus === 'Issued' && b.paymentStatus !== 'Paid')
  const paid = bills.filter(b => b.paymentStatus === 'Paid')
  const outstandingMinor = bills.reduce((sum, b) => sum + (b.balanceMinor || 0), 0)
  const recent = [...payments].sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt)).slice(0, 6)

  return (
    <BillingLayout title={t('billing.title')}>
      <div className="flex flex-col gap-6">
        <div className="flex justify-end items-center gap-2">
          <RefreshButton onRefresh={fetchDashboardData} />
          <Button onClick={() => setCreateOpen(true)}>{t('billing.createInvoice')}</Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard label={t('billing.todaysBills')} value={todaysBills.length} />
          <StatCard label={t('billing.pendingPayments')} value={pending.length} tone={pending.length ? 'warning' : 'ink'} />
          <StatCard label={t('billing.paidBills')} value={paid.length} tone="success" />
          <StatCard label={t('billing.outstandingBalance')} value={billingService.formatMoney(outstandingMinor)} tone={outstandingMinor ? 'danger' : 'ink'} />
        </div>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">{t('billing.recentTransactions')}</h2>
          <DataTable
            keyField="_id"
            emptyTitle="No transactions yet"
            columns={[
              { key: 'paidAt', label: t('common.date'), render: r => formatDate(r.paidAt) },
              { key: 'patient', label: t('common.patient'), render: r => patientById[r.patientId]?.name || '—' },
              { key: 'amount', label: t('billing.amount'), render: r => billingService.formatMoney(r.amountMinor) },
              { key: 'method', label: 'Method', render: r => r.method },
            ]}
            rows={recent}
          />
        </section>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">{t('billing.pendingPayments')}</h2>
          <DataTable
            keyField="_id"
            emptyTitle="No pending bills"
            columns={[
              { key: 'billNo', label: t('billing.invoice'), render: r => <span className="font-mono text-xs">{r.billNo}</span> },
              { key: 'patient', label: t('common.patient'), render: r => patientById[r.patientId]?.name || '—' },
              { key: 'total', label: t('billing.total'), render: r => billingService.formatMoney(r.totalMinor) },
              { key: 'balance', label: t('billing.balance'), render: r => billingService.formatMoney(r.balanceMinor) },
              { key: 'status', label: t('common.status'), render: r => <Badge status={r.paymentStatus} /> },
            ]}
            rows={[...pending].sort((a, b) => new Date(b.billDate) - new Date(a.billDate))}
            onRowClick={r => navigate(`/billing/bills/${r._id}`)}
          />
        </section>
      </div>

      <CreateInvoiceModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={load} />
    </BillingLayout>
  )
}
