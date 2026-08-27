import React, { useState } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import PatientChart from '../../components/PatientChart.jsx'
import PatientOverviewStats from '../../components/PatientOverviewStats.jsx'
import VisitList from '../../components/VisitList.jsx'
import VisitDetailModal from '../../components/VisitDetailModal.jsx'
import ConsultationModal from '../../components/ConsultationModal.jsx'
import LabOrderModal from '../../components/LabOrderModal.jsx'
import PrescriptionModal from '../../components/PrescriptionModal.jsx'
import RadiologyRequestModal from '../../components/RadiologyRequestModal.jsx'
import { Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { buildVisits, visitSummary } from '../../utils/visits.js'

export default function DoctorPatientRecord() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const appointmentId = searchParams.get('appointmentId') || undefined
  const navigate = useNavigate()
  const { state } = useActions()
  const { t } = useTranslation()

  const [consultOpen, setConsultOpen] = useState(false)
  const [labOpen, setLabOpen] = useState(false)
  const [rxOpen, setRxOpen] = useState(false)
  const [radOpen, setRadOpen] = useState(false)
  const [openVisit, setOpenVisit] = useState(null)

  const patient = state.patients.find(p => p.id === id)
  if (!patient) {
    return <Layout title="Patient not found"><p className="text-sm text-muted">No patient found for MRN {id}.</p></Layout>
  }

  const appointment = appointmentId ? state.appointments.find(a => a.id === appointmentId) : null
  const latestConsultation = [...state.consultations]
    .filter(c => c.patientId === patient.id && (!appointmentId || c.appointmentId === appointmentId))
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))[0]

  // Full visit history — see blueprint §17/§18. Finalised (Completed/Cancelled/
  // No-show) visits are read-only; only the open appointment stays editable
  // via the Consultation/Lab/Prescription modals above.
  const visits = buildVisits(state, patient.id)
  const summary = visitSummary(visits)
  const previousVisits = visits.filter(v => v.id !== appointmentId && v.isFinal)

  return (
    <Layout title={`Patient Record — ${patient.name}`}>
      <Button variant="ghost" onClick={() => navigate(-1)} className="mb-4 !px-0">← Back</Button>

      {appointment && (
        <div className="bg-brand-tint/60 border border-brand/20 rounded-xl px-4 py-3 mb-5 text-sm text-brand-dark flex flex-wrap items-center gap-2">
          <span className="font-medium">Today's appointment:</span> {appointment.date} · {appointment.time} — {appointment.reason}
        </div>
      )}

      <div className="flex flex-wrap gap-2 mb-5">
        <Button onClick={() => setConsultOpen(true)}>{latestConsultation ? 'Edit Consultation' : 'Start Consultation'}</Button>
        <Button variant="secondary" onClick={() => setLabOpen(true)}>+ Order Lab Test</Button>
        <Button variant="secondary" onClick={() => setRadOpen(true)}>{t('radiology.createRequest')}</Button>
        <Button variant="secondary" onClick={() => setRxOpen(true)}>+ Create Prescription</Button>
      </div>

      <div className="mb-5">
        <PatientOverviewStats summary={summary} />
      </div>

      {previousVisits.length > 0 && (
        <section className="mb-5">
          <h3 className="font-display text-base font-semibold text-ink mb-3">Previous Visits</h3>
          <p className="text-xs text-muted mb-3">Finalised visits are read-only — see blueprint §18. Open one to review the full history.</p>
          <VisitList visits={previousVisits} onOpen={setOpenVisit} />
        </section>
      )}

      <PatientChart
        patient={patient}
        sections={['overview', 'history', 'labs', 'radiology', 'prescriptions', 'timeline']}
      />

      <ConsultationModal
        open={consultOpen} onClose={() => setConsultOpen(false)}
        patient={patient} appointmentId={appointmentId} existing={latestConsultation}
      />
      <LabOrderModal open={labOpen} onClose={() => setLabOpen(false)} patient={patient} consultationId={latestConsultation?.id} />
      <RadiologyRequestModal open={radOpen} onClose={() => setRadOpen(false)} patient={patient} consultationId={latestConsultation?.id} />
      <PrescriptionModal open={rxOpen} onClose={() => setRxOpen(false)} patient={patient} consultationId={latestConsultation?.id} />
      <VisitDetailModal open={!!openVisit} onClose={() => setOpenVisit(null)} visit={openVisit} />
    </Layout>
  )
}
