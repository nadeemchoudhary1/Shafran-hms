import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as patientService from '../api/patientService.js'
import { getErrorMessage } from '../api/errors.js'
import RegisterPatientForm from './RegisterPatientForm.jsx'
import Badge from './Badge.jsx'
import { Field, Input, Button } from './FormField.jsx'

// Search-first registration flow (Step 14 §9): reception always checks
// for an existing patient — via the real backend search — before
// creating a new record, which is what the backend's own MRN-uniqueness
// and duplicate-detection design assumes.
export default function PatientSearchOrRegister({ onDone }) {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [matches, setMatches] = useState([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [searched, setSearched] = useState(false)
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    const term = q.trim()
    if (!term) { setMatches([]); setSearched(false); return }
    let cancelled = false
    setSearching(true)
    setSearchError('')
    const timer = setTimeout(async () => {
      try {
        const results = await patientService.searchPatients(term)
        if (cancelled) return
        setMatches(results)
        setSearched(true)
      } catch (err) {
        if (!cancelled) setSearchError(getErrorMessage(err))
      } finally {
        if (!cancelled) setSearching(false)
      }
    }, 300)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [q])

  function openExisting(patient) {
    onDone?.()
    navigate(`/reception/patients/${patient._id}`)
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
        <Input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="e.g. SH-000001, Arman Karim, +992 ..." />
      </Field>

      {searching && <p className="text-sm text-muted">Searching…</p>}
      {searchError && <p className="text-sm text-danger">{searchError}</p>}

      {!searching && searched && (
        matches.length > 0 ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-ink">Existing patient{matches.length > 1 ? 's' : ''} found:</p>
            {matches.map(p => (
              <div key={p._id} className="flex items-center justify-between gap-3 border border-borderc rounded-lg p-3">
                <div>
                  <p className="text-sm font-medium text-ink">{p.name} <span className="font-mono text-xs text-muted">— {p.mrn}</span></p>
                  <p className="text-xs text-muted mt-0.5">{p.phone} · {p.departmentCode || '—'} <Badge status={p.status} /></p>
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
