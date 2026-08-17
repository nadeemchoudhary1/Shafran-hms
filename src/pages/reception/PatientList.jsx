import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import Badge from '../../components/Badge.jsx'
import Modal from '../../components/Modal.jsx'
import PatientSearchOrRegister from '../../components/PatientSearchOrRegister.jsx'
import { Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { formatDate } from '../../utils/dates.js'

export default function ReceptionPatientList() {
  const { state } = useActions()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [registerOpen, setRegisterOpen] = useState(false)

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return state.patients
    return state.patients.filter(p =>
      p.name.toLowerCase().includes(term) || p.id.toLowerCase().includes(term) || p.phone.includes(term))
  }, [state.patients, q])

  function lastVisit(patientId) {
    const appts = state.appointments.filter(a => a.patientId === patientId)
      .sort((a, b) => new Date(b.date) - new Date(a.date))
    return appts[0]?.date
  }
  function doctorName(id) { return state.doctors.find(d => d.id === id)?.name || '—' }

  return (
    <Layout title="Patients">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Search by name, MRN or phone…" />
          <Button onClick={() => setRegisterOpen(true)}>+ Register New Patient</Button>
        </div>

        <DataTable
          emptyTitle="No patients found"
          emptyDescription="Try a different search term."
          columns={[
            { key: 'id', label: 'MRN', render: r => <span className="font-mono">{r.id}</span> },
            { key: 'name', label: 'Patient Name' },
            { key: 'age', label: 'Age' },
            { key: 'gender', label: 'Gender' },
            { key: 'phone', label: 'Phone', render: r => <span className="font-mono text-xs">{r.phone}</span> },
            { key: 'nationality', label: 'Nationality' },
            { key: 'department', label: 'Department' },
            { key: 'lastVisit', label: 'Last Visit', render: r => { const d = lastVisit(r.id); return d ? formatDate(d) : '—' } },
            { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
          ]}
          rows={filtered}
          onRowClick={r => navigate(`/reception/patients/${r.id}`)}
        />
      </div>

      <Modal open={registerOpen} onClose={() => setRegisterOpen(false)} title="Register New Patient" wide>
        <PatientSearchOrRegister onDone={() => setRegisterOpen(false)} />
      </Modal>
    </Layout>
  )
}
