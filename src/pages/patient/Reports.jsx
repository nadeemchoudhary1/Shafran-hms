import React from 'react'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import EmptyState from '../../components/EmptyState.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import { formatDate } from '../../utils/dates.js'

export default function PatientReports() {
  const { currentUser } = useAuth()
  const { state } = useActions()
  const patient = state.patients.find(p => p.id === currentUser.patientId)
  if (!patient) return <Layout title="Lab Reports"><p className="text-sm text-muted">No patient record linked to this account.</p></Layout>

  const reports = state.labReports.filter(r => r.patientId === patient.id && r.status === 'Verified')

  return (
    <Layout title="Lab Reports">
      {reports.length === 0 ? (
        <EmptyState title="No reports available yet" description="Verified lab reports will appear here as soon as they're released by the laboratory." />
      ) : (
        <div className="flex flex-col gap-4">
          {reports.map(r => (
            <div key={r.id} className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
              <div className="flex items-center justify-between mb-2">
                <p className="font-display font-semibold text-ink">{r.test}</p>
                <Badge status={r.status} />
              </div>
              <p className="text-xs text-muted font-mono mb-3">Sample date: {formatDate(r.sampleDate)}</p>
              <div className="bg-base/60 rounded-lg p-4 text-sm">
                <p><span className="font-medium">Result:</span> {r.result}</p>
                <p className="text-muted mt-1">Reference range: {r.referenceRange}</p>
                {r.remarks && <p className="text-muted mt-1">Remarks: {r.remarks}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </Layout>
  )
}
