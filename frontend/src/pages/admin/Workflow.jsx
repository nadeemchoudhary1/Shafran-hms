import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { buildVisits, visitSummary } from '../../utils/visits.js'
import { formatDate } from '../../utils/dates.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Level-1 patient journey overview — see blueprint §11. Each card summarises
// a patient's whole treatment course across every visit; opening a card goes
// to the Level-2 drill-down (Patient Activity page) with the full visit list.
export default function AdminWorkflow() {
  const { t } = useTranslation()
  const { state } = useActions()
  const navigate = useNavigate()
  const [q, setQ] = useState('')

  const patients = state.patients.filter(p => !q.trim() || p.name.toLowerCase().includes(q.toLowerCase()) || p.id.toLowerCase().includes(q.toLowerCase()))

  return (
    <Layout title={t('pageTitles.patientJourneys')}>
      <div className="flex flex-col gap-5">
        <SearchInput value={q} onChange={setQ} placeholder="Search by name or MRN…" />
        <div className="flex flex-col gap-4">
          {patients.map(p => {
            const visits = buildVisits(state, p.id)
            const summary = visitSummary(visits)
            return (
              <button
                key={p.id}
                onClick={() => navigate(`/admin/patients/${p.id}`)}
                className="text-left bg-surface border border-borderc rounded-xl p-5 shadow-card hover:border-brand/40 transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <p className="font-display font-semibold text-ink">{p.name}</p>
                    <p className="text-xs text-muted font-mono">{p.id}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {summary.latestTreatmentResponse && <Badge status={summary.latestTreatmentResponse} />}
                    <Badge tone={summary.activeTreatment ? 'success' : 'neutral'}>{summary.activeTreatment ? 'Active Treatment' : 'No Active Visit'}</Badge>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                  <Fact label="Total Visits" value={summary.totalVisits} />
                  <Fact label="First Visit" value={summary.firstVisit ? formatDate(summary.firstVisit) : '—'} />
                  <Fact label="Last Visit" value={summary.lastVisit ? formatDate(summary.lastVisit) : '—'} />
                  <Fact label="Next Follow-up" value={summary.nextFollowUp ? formatDate(summary.nextFollowUp) : 'None'} />
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </Layout>
  )
}

function Fact({ label, value }) {
  return (
    <div>
      <p className="text-xs text-muted uppercase tracking-wide mb-0.5">{label}</p>
      <p className="text-ink font-medium">{value}</p>
    </div>
  )
}
