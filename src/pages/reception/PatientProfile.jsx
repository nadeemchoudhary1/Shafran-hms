import React, { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import PatientChart from '../../components/PatientChart.jsx'
import AppointmentFormModal from '../../components/AppointmentFormModal.jsx'
import { Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'

export default function ReceptionPatientProfile() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { state } = useActions()
  const [apptOpen, setApptOpen] = useState(false)
  const patient = state.patients.find(p => p.id === id)

  if (!patient) {
    return <Layout title="Patient not found"><p className="text-sm text-muted">No patient found for MRN {id}.</p></Layout>
  }

  return (
    <Layout title={`Patient — ${patient.name}`}>
      <Button variant="ghost" onClick={() => navigate('/reception/patients')} className="mb-4 !px-0">← Back to Patients</Button>
      <PatientChart
        patient={patient}
        sections={['overview', 'appointments', 'timeline-basic']}
        extra={<Button onClick={() => setApptOpen(true)}>+ Create Appointment</Button>}
      />
      <AppointmentFormModal open={apptOpen} onClose={() => setApptOpen(false)} patient={patient} />
    </Layout>
  )
}
