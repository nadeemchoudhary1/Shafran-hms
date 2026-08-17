import React from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import PatientChart from '../../components/PatientChart.jsx'
import { Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { formatDateTime } from '../../utils/dates.js'

export default function AdminPatientActivity() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { state } = useActions()
  const patient = state.patients.find(p => p.id === id)

  if (!patient) {
    return <Layout title="Patient not found"><p className="text-sm text-muted">No patient found for MRN {id}.</p></Layout>
  }

  const relatedIds = [
    patient.id,
    ...state.appointments.filter(a => a.patientId === patient.id).map(a => a.id),
    ...state.consultations.filter(c => c.patientId === patient.id).map(c => c.id),
    ...state.labOrders.filter(o => o.patientId === patient.id).map(o => o.id),
    ...state.labReports.filter(r => r.patientId === patient.id).map(r => r.id),
    ...state.prescriptions.filter(p => p.patientId === patient.id).map(p => p.id),
  ]
  const activity = state.auditLogs.filter(a => relatedIds.includes(a.entityId)).sort((a, b) => new Date(a.at) - new Date(b.at))

  return (
    <Layout title={`Activity — ${patient.name}`}>
      <Button variant="ghost" onClick={() => navigate('/admin/patients')} className="mb-4 !px-0">← Back to Patient Database</Button>

      <div className="grid lg:grid-cols-2 gap-5">
        <PatientChart patient={patient} sections={['overview', 'history', 'labs', 'prescriptions', 'pharmacy', 'timeline']} />

        <section className="bg-surface border border-borderc rounded-xl p-5 shadow-card h-fit">
          <h3 className="font-display font-semibold text-ink mb-4">Who Did What</h3>
          <ol className="flex flex-col gap-3.5">
            {activity.map(a => (
              <li key={a.id} className="text-sm border-l-2 border-saffron/50 pl-3">
                <p className="font-medium text-ink">{a.action}</p>
                <p className="text-muted text-xs mt-0.5">By {a.by} ({a.byRole}) · {formatDateTime(a.at)}</p>
              </li>
            ))}
            {activity.length === 0 && <p className="text-sm text-muted">No recorded activity yet.</p>}
          </ol>
        </section>
      </div>
    </Layout>
  )
}
