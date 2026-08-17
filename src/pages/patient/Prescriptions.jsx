import React from 'react'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import EmptyState from '../../components/EmptyState.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import { formatDate } from '../../utils/dates.js'

export default function PatientPrescriptions() {
  const { currentUser } = useAuth()
  const { state } = useActions()
  const patient = state.patients.find(p => p.id === currentUser.patientId)
  if (!patient) return <Layout title="Prescriptions"><p className="text-sm text-muted">No patient record linked to this account.</p></Layout>

  const prescriptions = state.prescriptions.filter(p => p.patientId === patient.id)
  const doctor = state.doctors.find(d => d.id === patient.doctorId)

  return (
    <Layout title="Prescriptions">
      {prescriptions.length === 0 ? (
        <EmptyState title="No prescriptions yet" />
      ) : (
        <div className="flex flex-col gap-4">
          {prescriptions.map(rx => (
            <div key={rx.id} className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
              <div className="flex items-center justify-between mb-1">
                <p className="font-display font-semibold text-ink">Prescribed by {doctor?.name}</p>
                <Badge status={rx.status} />
              </div>
              <p className="text-xs text-muted font-mono mb-3">{formatDate(rx.createdAt)}</p>
              <ul className="text-sm flex flex-col gap-1.5">
                {rx.medicines.map(m => (
                  <li key={m.id} className="flex items-center justify-between border-b border-borderc last:border-0 py-1.5">
                    <span>{m.name} — {m.dose}, {m.frequency}, {m.duration}</span>
                    <span className="text-muted text-xs">{m.instructions}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Layout>
  )
}
