import React, { useState } from 'react'
import Layout from '../../components/Layout.jsx'
import PatientOverviewStats from '../../components/PatientOverviewStats.jsx'
import VisitList from '../../components/VisitList.jsx'
import VisitDetailModal from '../../components/VisitDetailModal.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import { buildVisits, visitSummary } from '../../utils/visits.js'

export default function PatientHistory() {
  const { currentUser } = useAuth()
  const { state } = useActions()
  const [openVisit, setOpenVisit] = useState(null)
  const patient = state.patients.find(p => p.id === currentUser.patientId)
  if (!patient) return <Layout title="Visit History"><p className="text-sm text-muted">No patient record linked to this account.</p></Layout>

  const visits = buildVisits(state, patient.id)
  const summary = visitSummary(visits)

  return (
    <Layout title="Visit History">
      <div className="flex flex-col gap-5">
        <PatientOverviewStats summary={summary} />
        <section>
          <h3 className="font-display text-base font-semibold text-ink mb-3">My Visits</h3>
          <VisitList visits={visits} onOpen={setOpenVisit} emptyTitle="No visits recorded yet" />
        </section>
      </div>
      <VisitDetailModal open={!!openVisit} onClose={() => setOpenVisit(null)} visit={openVisit} />
    </Layout>
  )
}
