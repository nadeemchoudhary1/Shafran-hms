import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import StatCard from '../../components/StatCard.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import * as labService from '../../api/labService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { formatDate } from '../../utils/dates.js'

// Step 14D — real backend data only. `listLabOrders` isn't scoped to a
// single doctor/patient for the `lab` role (any lab tech may pick up any
// pending order, matching the real workflow) — this fetches one bounded
// page (limit 100) of active orders via the real endpoint, never the
// full hospital dataset filtered in React. Patient names aren't
// returned by this endpoint (no populate option), so each unique
// patientId on the page is resolved via the same GET /patients/:id lab
// staff already have access to (patients.view).
export default function LabDashboard() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [orders, setOrders] = useState([])
  const [patientById, setPatientById] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { items } = await labService.listLabOrders({ limit: 100 })
      setOrders(items)
      const uniqueIds = [...new Set(items.map(o => o.patientId))]
      const patients = await Promise.all(uniqueIds.map(pid => patientService.getPatient(pid).catch(() => null)))
      setPatientById(Object.fromEntries(uniqueIds.map((pid, i) => [pid, patients[i]])))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) return <Layout title="Laboratory — Overview"><p className="text-sm text-muted">Loading…</p></Layout>
  if (error) {
    return (
      <Layout title="Laboratory — Overview">
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>Retry</Button>
      </Layout>
    )
  }

  const counts = {
    Pending: orders.filter(o => o.status === 'Pending').length,
    'Sample Collected': orders.filter(o => o.status === 'Sample Collected').length,
    Testing: orders.filter(o => o.status === 'Testing').length,
    'Result Entered': orders.filter(o => o.status === 'Result Entered').length,
    'Report Ready': orders.filter(o => o.status === 'Report Ready').length,
  }

  const pending = orders.filter(o => o.status !== 'Report Ready' && o.status !== 'Cancelled')
    .sort((a, b) => new Date(a.orderedAt) - new Date(b.orderedAt))

  return (
    <Layout title="Laboratory — Overview">
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {Object.entries(counts).map(([k, v]) => <StatCard key={k} label={k} value={v} />)}
        </div>

        <section>
          <h2 className="font-display text-base font-semibold text-ink mb-3">Lab Orders</h2>
          <DataTable
            keyField="_id"
            emptyTitle="No lab orders yet"
            columns={[
              { key: 'orderNo', label: 'Order No.', render: r => <span className="font-mono text-xs">{r.orderNo}</span> },
              { key: 'patient', label: 'Patient Name', render: r => patientById[r.patientId]?.name || '—' },
              { key: 'mrn', label: 'MRN', render: r => <span className="font-mono text-xs">{patientById[r.patientId]?.mrn || '—'}</span> },
              { key: 'test', label: 'Test', render: r => r.tests.map(t => t.name).join(', ') },
              { key: 'date', label: 'Order Date', render: r => formatDate(r.orderedAt) },
              { key: 'priority', label: 'Priority', render: r => <Badge tone={r.priority === 'STAT' ? 'danger' : r.priority === 'Urgent' ? 'warning' : 'neutral'}>{r.priority}</Badge> },
              { key: 'status', label: 'Status', render: r => <Badge status={r.status} /> },
            ]}
            rows={pending}
            onRowClick={r => navigate(`/lab/orders/${r._id}`)}
          />
        </section>
      </div>
    </Layout>
  )
}
