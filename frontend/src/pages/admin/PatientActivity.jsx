import React, { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import PatientChart from '../../components/PatientChart.jsx'
import PatientOverviewStats from '../../components/PatientOverviewStats.jsx'
import VisitList from '../../components/VisitList.jsx'
import VisitDetailModal from '../../components/VisitDetailModal.jsx'
import Tabs from '../../components/Tabs.jsx'
import Badge from '../../components/Badge.jsx'
import EmptyState from '../../components/EmptyState.jsx'
import { Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { buildVisits, visitSummary, prescriptionHistory, medicationHistory, doctorName } from '../../utils/visits.js'
import { formatDate, formatDateTime } from '../../utils/dates.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { translateGender } from '../../utils/enumLabels.js'

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'visits', label: 'Visits' },
  { key: 'consultations', label: 'Consultations' },
  { key: 'lab', label: 'Lab' },
  { key: 'prescriptions', label: 'Prescriptions' },
  { key: 'medications', label: 'Medications' },
  { key: 'progress', label: 'Treatment Progress' },
  { key: 'documents', label: 'Documents' },
  { key: 'activity', label: 'Activity' },
]

// Level-2 patient drill-down — see blueprint §11/§13. Reached from either the
// Patient Database list or a Patient Journeys card.
export default function AdminPatientActivity() {
  const { t } = useTranslation()
  const { id } = useParams()
  const navigate = useNavigate()
  const { state } = useActions()
  const patient = state.patients.find(p => p.id === id)
  const [tab, setTab] = useState('overview')
  const [openVisit, setOpenVisit] = useState(null)

  if (!patient) {
    return <Layout title={t('pageTitles.patientNotFound')}><p className="text-sm text-muted">No patient found for MRN {id}.</p></Layout>
  }

  const visits = buildVisits(state, patient.id)
  const summary = visitSummary(visits)
  const rxHistory = prescriptionHistory(visits)
  const medHistory = medicationHistory(visits)

  const relatedIds = [
    patient.id,
    ...state.appointments.filter(a => a.patientId === patient.id).map(a => a.id),
    ...state.consultations.filter(c => c.patientId === patient.id).map(c => c.id),
    ...state.labOrders.filter(o => o.patientId === patient.id).map(o => o.id),
    ...state.labReports.filter(r => r.patientId === patient.id).map(r => r.id),
    ...state.prescriptions.filter(p => p.patientId === patient.id).map(p => p.id),
  ]
  const activity = state.auditLogs.filter(a => relatedIds.includes(a.entityId)).sort((a, b) => new Date(b.at) - new Date(a.at))

  return (
    <Layout title={`Patient Journey — ${patient.name}`}>
      <Button variant="ghost" onClick={() => navigate(-1)} className="mb-4 !px-0">← Back</Button>

      <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">{patient.name}</h2>
          <p className="text-sm text-muted font-mono">{patient.id} · {patient.age} · {translateGender(t, patient.gender)}</p>
        </div>
        <Badge status={patient.status} />
      </div>

      <Tabs tabs={TABS} active={tab} onChange={setTab} />

      <div className="mt-5">
        {tab === 'overview' && (
          <div className="flex flex-col gap-5">
            <PatientOverviewStats summary={summary} />
            <PatientChart patient={patient} sections={['overview']} />
          </div>
        )}

        {tab === 'visits' && (
          <VisitList visits={visits} onOpen={setOpenVisit} />
        )}

        {tab === 'consultations' && (
          <PatientChart patient={patient} sections={['history']} />
        )}

        {tab === 'lab' && (
          <PatientChart patient={patient} sections={['labs', 'radiology']} />
        )}

        {tab === 'prescriptions' && (
          rxHistory.length === 0 ? <EmptyState title="No prescriptions yet" /> : (
            <div className="bg-surface border border-borderc rounded-xl shadow-card overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-borderc bg-base/60 text-left">
                    {['Date', 'Visit', 'Doctor', 'Medicines', 'Status'].map(h => (
                      <th key={h} className="px-4 py-3 font-medium text-muted text-xs uppercase tracking-wide whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rxHistory.map(rx => (
                    <tr key={rx.id} className="border-b border-borderc last:border-0">
                      <td className="px-4 py-3 font-mono text-xs">{formatDate(rx.createdAt)}</td>
                      <td className="px-4 py-3">Visit #{rx.visitNumber}</td>
                      <td className="px-4 py-3">{doctorName(state, rx.doctorId)}</td>
                      <td className="px-4 py-3">{rx.medicines.map(m => m.name).join(', ')}</td>
                      <td className="px-4 py-3"><Badge status={rx.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === 'medications' && (
          medHistory.length === 0 ? <EmptyState title="No medication history yet" /> : (
            <div className="flex flex-col gap-3">
              {medHistory.map(m => (
                <div key={m.name} className="bg-surface border border-borderc rounded-xl p-4 shadow-card flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <p className="font-medium text-ink">{m.name}</p>
                    <p className="text-xs text-muted mt-0.5">Started Visit #{m.startVisit} ({formatDate(m.startDate)}) · Last dose {m.lastDose} at Visit #{m.lastVisit} ({formatDate(m.lastDate)})</p>
                  </div>
                  <Badge tone={m.active ? 'success' : 'neutral'}>{m.active ? 'Active' : 'Completed'}</Badge>
                </div>
              ))}
            </div>
          )
        )}

        {tab === 'progress' && (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-muted bg-base/60 rounded-lg px-3 py-2 border border-borderc">Demo metric — clinical progress labels shown here are illustrative sample data, not a real medical assessment.</p>
            {[...visits].reverse().map(v => (
              <div key={v.id} className="bg-surface border border-borderc rounded-xl p-4 shadow-card flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <p className="font-medium text-ink text-sm">Visit #{v.visitNumber} — {formatDate(v.date)}</p>
                  <p className="text-xs text-muted mt-0.5">{v.type}</p>
                </div>
                {v.treatmentResponse ? <Badge status={v.treatmentResponse} /> : <span className="text-xs text-muted">Not yet assessed</span>}
              </div>
            ))}
          </div>
        )}

        {tab === 'documents' && (
          <EmptyState title="No documents uploaded" description="Document upload/storage is out of scope for this demo phase." />
        )}

        {tab === 'activity' && (
          <ol className="flex flex-col gap-3.5">
            {activity.map(a => (
              <li key={a.id} className="text-sm border-l-2 border-saffron/50 pl-3">
                <p className="font-medium text-ink">{a.action}</p>
                <p className="text-muted text-xs mt-0.5">By {a.by} ({a.byRole}) · {formatDateTime(a.at)}</p>
              </li>
            ))}
            {activity.length === 0 && <p className="text-sm text-muted">No recorded activity yet.</p>}
          </ol>
        )}
      </div>

      <VisitDetailModal open={!!openVisit} onClose={() => setOpenVisit(null)} visit={openVisit} />
    </Layout>
  )
}
