import React from 'react'
import Layout from '../../components/Layout.jsx'
import PatientChart from '../../components/PatientChart.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useAuth } from '../../demo/store/AuthContext.jsx'

export default function PatientHistory() {
  const { currentUser } = useAuth()
  const { state } = useActions()
  const patient = state.patients.find(p => p.id === currentUser.patientId)
  if (!patient) return <Layout title="My History"><p className="text-sm text-muted">No patient record linked to this account.</p></Layout>

  return (
    <Layout title="My History">
      <PatientChart
        patient={patient}
        sections={['overview', 'history', 'timeline']}
      />
    </Layout>
  )
}
