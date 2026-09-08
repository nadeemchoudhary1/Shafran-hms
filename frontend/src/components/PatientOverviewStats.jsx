import React from 'react'
import StatCard from './StatCard.jsx'
import Badge from './Badge.jsx'
import { formatDate } from '../utils/dates.js'

// Level-1 patient overview — see blueprint §11.
export default function PatientOverviewStats({ summary }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      <StatCard label="Total Visits" value={summary.totalVisits} />
      <StatCard label="First Visit" value={summary.firstVisit ? formatDate(summary.firstVisit) : '—'} />
      <StatCard label="Last Visit" value={summary.lastVisit ? formatDate(summary.lastVisit) : '—'} />
      <StatCard label="Next Follow-up" value={summary.nextFollowUp ? formatDate(summary.nextFollowUp) : 'None scheduled'} />
      <StatCard label="Active Treatment" value={summary.activeTreatment ? 'Yes' : 'No'} tone={summary.activeTreatment ? 'success' : 'ink'} />
      <StatCard label="Total Lab Tests" value={summary.totalLabTests} />
      <StatCard label="Total Prescriptions" value={summary.totalPrescriptions} />
      <StatCard label="Medicines Issued" value={summary.medicinesIssued} />
      <div className="bg-surface border border-borderc rounded-xl p-4 shadow-card flex flex-col gap-1.5 min-w-0">
        <span className="text-xs font-medium text-muted uppercase tracking-wide">Treatment Progress</span>
        {summary.latestTreatmentResponse ? <Badge status={summary.latestTreatmentResponse} /> : <span className="text-sm text-muted">Not yet assessed</span>}
      </div>
    </div>
  )
}
