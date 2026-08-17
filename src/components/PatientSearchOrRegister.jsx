import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useActions } from '../demo/store/actions.js'
import RegisterPatientForm from './RegisterPatientForm.jsx'
import Badge from './Badge.jsx'
import { Field, Input, Button } from './FormField.jsx'

// Search-first registration flow — see blueprint §28/§30. Reception always
// checks for an existing patient before creating a new MRN, which is what
// keeps the demo's "one patient record, many routes in" story consistent.
export default function PatientSearchOrRegister({ onDone }) {
  const { state } = useActions()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [searched, setSearched] = useState(false)
  const [creating, setCreating] = useState(false)

  const term = q.trim().toLowerCase()
  const matches = term
    ? state.patients.filter(p =>
      p.id.toLowerCase().includes(term) ||
      p.name.toLowerCase().includes(term) ||
      p.phone.includes(q.trim()) ||
      (p.passportId && p.passportId.toLowerCase().includes(term)))
    : []

  function openExisting(patient) {
    onDone?.()
    navigate(`/reception/patients/${patient.id}`)
  }

  if (creating) {
    return (
      <div className="flex flex-col gap-4">
        <Button variant="ghost" className="!px-0 self-start" onClick={() => setCreating(false)}>← Back to search</Button>
        <RegisterPatientForm onDone={onDone} onUseExisting={openExisting} prefill={{ phone: /\d/.test(q) ? q.trim() : '' }} />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <Field label="Search by MRN, name, phone or passport/ID">
        <Input autoFocus value={q} onChange={e => { setQ(e.target.value); setSearched(true) }} placeholder="e.g. SH-000001, Arman Karim, +992 ..." />
      </Field>

      {searched && term && (
        matches.length > 0 ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-ink">Existing patient{matches.length > 1 ? 's' : ''} found:</p>
            {matches.map(p => (
              <div key={p.id} className="flex items-center justify-between gap-3 border border-borderc rounded-lg p-3">
                <div>
                  <p className="text-sm font-medium text-ink">{p.name} <span className="font-mono text-xs text-muted">— {p.id}</span></p>
                  <p className="text-xs text-muted mt-0.5">{p.phone} · {p.department} <Badge status={p.status} /></p>
                </div>
                <Button onClick={() => openExisting(p)}>Open Profile</Button>
              </div>
            ))}
            <p className="text-xs text-muted mt-1">Not the right patient?</p>
            <Button variant="secondary" className="self-start" onClick={() => setCreating(true)}>Create New Patient</Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted">No existing patient matches "{q}".</p>
            <Button className="self-start" onClick={() => setCreating(true)}>+ Create New Patient</Button>
          </div>
        )
      )}

      {!searched && (
        <Button className="self-start" onClick={() => setCreating(true)}>+ Create New Patient</Button>
      )}
    </div>
  )
}
