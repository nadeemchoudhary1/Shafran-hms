import React, { useCallback, useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import EmptyState from '../../components/EmptyState.jsx'
import { Button } from '../../components/FormField.jsx'
import RefreshButton from '../../components/RefreshButton.jsx'
import * as billingService from '../../api/billingService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate, formatDateTime } from '../../utils/dates.js'

// Step 14G — real backend data only. GET /billing/bills and GET
// /billing/payments both auto-scope a patient caller to their own
// records server-side (the patient role holds billing.view). No new
// endpoint was invented — this only surfaces what already exists.
export default function PatientBilling() {
  const { t } = useTranslation()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [bills, setBills] = useState([])
  const [payments, setPayments] = useState([])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [billResult, paymentResult] = await Promise.allSettled([
        billingService.listBills({ limit: 50 }),
        billingService.listPayments({ limit: 50 }),
      ])
      if (billResult.status === 'fulfilled') setBills(billResult.value.items)
      if (paymentResult.status === 'fulfilled') setPayments(paymentResult.value.items)
      const failed = [billResult, paymentResult].find(r => r.status === 'rejected')
      if (failed) throw failed.reason
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) return <Layout title={t('nav.billing')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('nav.billing')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </Layout>
    )
  }

  const outstandingMinor = bills.filter(b => b.billStatus === 'Issued').reduce((sum, b) => sum + (b.balanceMinor || 0), 0)

  return (
    <Layout title={t('nav.billing')}>
      <div className="flex justify-end mb-4"><RefreshButton onRefresh={load} /></div>
      {bills.length === 0 ? (
        <EmptyState title={t('portal.noBills')} />
      ) : (
        <div className="flex flex-col gap-6">
          {outstandingMinor > 0 && (
            <div className="bg-warning-tint border border-warning/25 rounded-xl px-4 py-3 text-sm text-warning">
              {t('billing.outstandingBalance')}: <span className="font-semibold">{billingService.formatMoney(outstandingMinor)}</span>
            </div>
          )}
          <div className="flex flex-col gap-4">
            {bills.map(bill => (
              <div key={bill._id} className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
                <div className="flex items-center justify-between mb-1 flex-wrap gap-1.5">
                  <p className="font-display font-semibold text-ink font-mono text-sm">{bill.billNo}</p>
                  <div className="flex items-center gap-1.5">
                    <Badge status={bill.billStatus} />
                    <Badge status={bill.paymentStatus} />
                  </div>
                </div>
                <p className="text-xs text-muted font-mono mb-3">{formatDate(bill.billDate)}</p>
                <ul className="text-sm flex flex-col gap-1 mb-3">
                  {bill.items.map(item => (
                    <li key={item._id} className="flex items-center justify-between border-b border-borderc last:border-0 py-1.5">
                      <span>{item.description}</span>
                      <span className="font-mono text-xs">{billingService.formatMoney(item.lineTotalMinor)}</span>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-col gap-1 text-sm max-w-xs ml-auto">
                  <Row label={t('billing.total')} value={bill.totalMinor} />
                  <Row label={t('billing.amountPaid')} value={bill.paidAmountMinor} />
                  <Row label={t('billing.balance')} value={bill.balanceMinor} bold />
                </div>
              </div>
            ))}
          </div>

          {payments.length > 0 && (
            <section>
              <h3 className="font-display text-base font-semibold text-ink mb-3">{t('nav.payments')}</h3>
              <div className="flex flex-col gap-2">
                {payments.map(p => (
                  <div key={p._id} className="bg-surface border border-borderc rounded-xl p-4 shadow-card flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <p className="text-sm font-mono">{p.receiptNo}</p>
                      <p className="text-xs text-muted font-mono">{formatDateTime(p.paidAt)} · {p.method}</p>
                    </div>
                    <span className="font-mono text-sm">{billingService.formatMoney(p.amountMinor)}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </Layout>
  )
}

function Row({ label, value, bold }) {
  return (
    <div className={`flex items-center justify-between ${bold ? 'font-semibold text-ink pt-1 border-t border-borderc mt-1' : 'text-muted'}`}>
      <span>{label}</span>
      <span className="font-mono">{billingService.formatMoney(value)}</span>
    </div>
  )
}
