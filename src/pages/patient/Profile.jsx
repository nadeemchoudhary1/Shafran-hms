import React from 'react'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useAuth } from '../../demo/store/AuthContext.jsx'
import { formatDate } from '../../utils/dates.js'

export default function PatientProfile() {
  const { currentUser } = useAuth()
  const { state } = useActions()
  const patient = state.patients.find(p => p.id === currentUser.patientId)
  if (!patient) return <Layout title="My Profile"><p className="text-sm text-muted">No patient record linked to this account.</p></Layout>

  const doctor = state.doctors.find(d => d.id === patient.doctorId)

  return (
    <Layout title="My Profile">
      <div className="bg-surface border border-borderc rounded-xl p-5 shadow-card max-w-2xl">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-ink">{patient.name}</h2>
            <p className="text-sm text-muted font-mono">MRN {patient.id}</p>
          </div>
          <Badge status={patient.status} />
        </div>
        <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
          <Fact label="Date of Birth" value={formatDate(patient.dob)} />
          <Fact label="Age / Gender" value={`${patient.age} · ${patient.gender}`} />
          <Fact label="Phone" value={patient.phone} mono />
          <Fact label="Email" value={patient.email || '—'} />
          <Fact label="Nationality" value={patient.nationality} />
          <Fact label="Preferred Language" value={patient.language} />
          <Fact label="Passport / ID" value={patient.passportId} mono />
          <Fact label="Address" value={patient.address} />
          <Fact label="Emergency Contact" value={patient.emergencyContact || '—'} />
          <Fact label="Assigned Doctor" value={doctor?.name || '—'} />
          <Fact label="Department" value={patient.department} />
          <Fact label="Registered" value={formatDate(patient.registeredAt)} />
        </dl>
        <p className="text-xs text-muted mt-5 pt-4 border-t border-borderc">
          To update your personal information, please contact reception. Self-service profile editing is not yet available in this demo.
        </p>
      </div>
    </Layout>
  )
}

function Fact({ label, value, mono }) {
  return (
    <div>
      <dt className="text-xs text-muted uppercase tracking-wide mb-0.5">{label}</dt>
      <dd className={`text-ink ${mono ? 'font-mono text-xs' : ''}`}>{value || '—'}</dd>
    </div>
  )
}
