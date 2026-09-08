import React from 'react'
import Layout from '../../components/Layout.jsx'
import MyTasks from '../../components/MyTasks.jsx'

export default function WorkerDashboard() {
  return (
    <Layout title="My Tasks">
      <p className="text-sm text-muted mb-5">Tasks assigned to you by hospital administration. This role does not have access to patient medical information.</p>
      <MyTasks />
    </Layout>
  )
}
