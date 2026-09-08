import React from 'react'
import Layout from '../../components/Layout.jsx'
import StatCard from '../../components/StatCard.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { todayISO } from '../../utils/dates.js'

// Aggregate cross-module snapshot — see blueprint §7. Reads the same shared
// demo state every other page does; nothing here is a separate data source.
export default function AdminReports() {
  const { state } = useActions()
  const { t } = useTranslation()
  const today = todayISO()

  const totalRevenue = state.payments.reduce((sum, p) => sum + p.amount, 0)
  const outstanding = state.bills.reduce((sum, b) => sum + b.balance, 0)
  const completedVisits = state.appointments.filter(a => a.status === 'Completed').length
  const activeAdmissions = state.ipdAdmissions.filter(a => a.status === 'Admitted').length
  const verifiedLabReports = state.labReports.filter(r => r.status === 'Verified').length
  const verifiedRadiologyReports = state.radiologyReports.filter(r => r.status === 'Verified').length
  const medicinesIssuedUnits = state.medicineIssues.reduce((sum, i) => sum + i.items.reduce((s, it) => s + it.quantity, 0), 0)
  const openTasks = state.tasks.filter(t2 => t2.status !== 'Completed').length
  const newPatientsToday = state.patients.filter(p => p.registeredAt?.slice(0, 10) === today).length

  return (
    <Layout title={t('nav.reports')}>
      <div className="flex flex-col gap-6">
        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">Patients &amp; Visits</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard label={t('nav.patients')} value={state.patients.length} />
            <StatCard label="New Today" value={newPatientsToday} />
            <StatCard label={t('opd.completedVisits')} value={completedVisits} />
            <StatCard label={t('ipd.admittedPatients')} value={activeAdmissions} />
          </div>
        </section>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">Diagnostics &amp; Pharmacy</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard label="Verified Lab Reports" value={verifiedLabReports} />
            <StatCard label="Verified Radiology Reports" value={verifiedRadiologyReports} />
            <StatCard label="Medicine Units Issued" value={medicinesIssuedUnits} />
            <StatCard label={t('nav.tasks')} value={openTasks} />
          </div>
        </section>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">{t('billing.title')}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <StatCard label="Total Revenue Collected" value={`$${totalRevenue.toFixed(2)}`} tone="success" />
            <StatCard label={t('billing.outstandingBalance')} value={`$${outstanding.toFixed(2)}`} tone={outstanding ? 'warning' : 'ink'} />
            <StatCard label={t('nav.bills')} value={state.bills.length} />
          </div>
        </section>
      </div>
    </Layout>
  )
}
