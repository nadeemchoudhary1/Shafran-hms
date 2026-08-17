import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './demo/store/AuthContext.jsx'
import { ROLE_HOME } from './utils/permissions.js'
import RequireRole from './components/RequireRole.jsx'

import Login from './pages/Login.jsx'
import PatientRegister from './pages/PatientRegister.jsx'

import ReceptionDashboard from './pages/reception/Dashboard.jsx'
import ReceptionPatientList from './pages/reception/PatientList.jsx'
import ReceptionPatientProfile from './pages/reception/PatientProfile.jsx'
import ReceptionAppointments from './pages/reception/Appointments.jsx'
import ReceptionTasks from './pages/reception/Tasks.jsx'

import DoctorDashboard from './pages/doctor/Dashboard.jsx'
import DoctorAppointments from './pages/doctor/Appointments.jsx'
import DoctorPatients from './pages/doctor/Patients.jsx'
import DoctorPatientRecord from './pages/doctor/PatientRecord.jsx'
import DoctorTasks from './pages/doctor/Tasks.jsx'

import LabDashboard from './pages/lab/Dashboard.jsx'
import LabOrdersList from './pages/lab/OrdersList.jsx'
import LabOrderDetail from './pages/lab/OrderDetail.jsx'
import LabTasks from './pages/lab/Tasks.jsx'

import PharmacyDashboard from './pages/pharmacy/Dashboard.jsx'
import PharmacyPrescriptionsList from './pages/pharmacy/PrescriptionsList.jsx'
import PharmacyPrescriptionDetail from './pages/pharmacy/PrescriptionDetail.jsx'
import PharmacyInventory from './pages/pharmacy/Inventory.jsx'
import PharmacyPatients from './pages/pharmacy/Patients.jsx'
import PharmacyTasks from './pages/pharmacy/Tasks.jsx'

import PatientDashboard from './pages/patient/Dashboard.jsx'
import PatientHistory from './pages/patient/History.jsx'
import PatientReports from './pages/patient/Reports.jsx'
import PatientPrescriptions from './pages/patient/Prescriptions.jsx'
import PatientAppointments from './pages/patient/Appointments.jsx'
import PatientBookAppointment from './pages/patient/BookAppointment.jsx'
import PatientProfile from './pages/patient/Profile.jsx'

import WorkerDashboard from './pages/worker/Dashboard.jsx'

import AdminDashboard from './pages/admin/Dashboard.jsx'
import AdminPatients from './pages/admin/Patients.jsx'
import AdminPatientActivity from './pages/admin/PatientActivity.jsx'
import AdminAppointments from './pages/admin/Appointments.jsx'
import AdminWorkflow from './pages/admin/Workflow.jsx'
import AdminTasks from './pages/admin/Tasks.jsx'
import AdminAudit from './pages/admin/Audit.jsx'

export default function App() {
  const { currentUser } = useAuth()

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<PatientRegister />} />

      {/* Reception */}
      <Route path="/reception" element={<RequireRole role="receptionist"><ReceptionDashboard /></RequireRole>} />
      <Route path="/reception/patients" element={<RequireRole role="receptionist"><ReceptionPatientList /></RequireRole>} />
      <Route path="/reception/patients/:id" element={<RequireRole role="receptionist"><ReceptionPatientProfile /></RequireRole>} />
      <Route path="/reception/appointments" element={<RequireRole role="receptionist"><ReceptionAppointments /></RequireRole>} />
      <Route path="/reception/tasks" element={<RequireRole role="receptionist"><ReceptionTasks /></RequireRole>} />

      {/* Doctor */}
      <Route path="/doctor" element={<RequireRole role="doctor"><DoctorDashboard /></RequireRole>} />
      <Route path="/doctor/appointments" element={<RequireRole role="doctor"><DoctorAppointments /></RequireRole>} />
      <Route path="/doctor/patients" element={<RequireRole role="doctor"><DoctorPatients /></RequireRole>} />
      <Route path="/doctor/patients/:id" element={<RequireRole role="doctor"><DoctorPatientRecord /></RequireRole>} />
      <Route path="/doctor/tasks" element={<RequireRole role="doctor"><DoctorTasks /></RequireRole>} />

      {/* Laboratory */}
      <Route path="/lab" element={<RequireRole role="lab"><LabDashboard /></RequireRole>} />
      <Route path="/lab/orders" element={<RequireRole role="lab"><LabOrdersList /></RequireRole>} />
      <Route path="/lab/orders/:orderId" element={<RequireRole role="lab"><LabOrderDetail /></RequireRole>} />
      <Route path="/lab/tasks" element={<RequireRole role="lab"><LabTasks /></RequireRole>} />

      {/* Pharmacy */}
      <Route path="/pharmacy" element={<RequireRole role="pharmacist"><PharmacyDashboard /></RequireRole>} />
      <Route path="/pharmacy/prescriptions" element={<RequireRole role="pharmacist"><PharmacyPrescriptionsList /></RequireRole>} />
      <Route path="/pharmacy/prescriptions/:id" element={<RequireRole role="pharmacist"><PharmacyPrescriptionDetail /></RequireRole>} />
      <Route path="/pharmacy/inventory" element={<RequireRole role="pharmacist"><PharmacyInventory /></RequireRole>} />
      <Route path="/pharmacy/patients" element={<RequireRole role="pharmacist"><PharmacyPatients /></RequireRole>} />
      <Route path="/pharmacy/tasks" element={<RequireRole role="pharmacist"><PharmacyTasks /></RequireRole>} />

      {/* Patient */}
      <Route path="/patient" element={<RequireRole role="patient"><PatientDashboard /></RequireRole>} />
      <Route path="/patient/appointments" element={<RequireRole role="patient"><PatientAppointments /></RequireRole>} />
      <Route path="/patient/book" element={<RequireRole role="patient"><PatientBookAppointment /></RequireRole>} />
      <Route path="/patient/history" element={<RequireRole role="patient"><PatientHistory /></RequireRole>} />
      <Route path="/patient/reports" element={<RequireRole role="patient"><PatientReports /></RequireRole>} />
      <Route path="/patient/prescriptions" element={<RequireRole role="patient"><PatientPrescriptions /></RequireRole>} />
      <Route path="/patient/profile" element={<RequireRole role="patient"><PatientProfile /></RequireRole>} />

      {/* Worker */}
      <Route path="/worker" element={<RequireRole role="worker"><WorkerDashboard /></RequireRole>} />

      {/* Admin */}
      <Route path="/admin" element={<RequireRole role="admin"><AdminDashboard /></RequireRole>} />
      <Route path="/admin/patients" element={<RequireRole role="admin"><AdminPatients /></RequireRole>} />
      <Route path="/admin/patients/:id" element={<RequireRole role="admin"><AdminPatientActivity /></RequireRole>} />
      <Route path="/admin/appointments" element={<RequireRole role="admin"><AdminAppointments /></RequireRole>} />
      <Route path="/admin/workflow" element={<RequireRole role="admin"><AdminWorkflow /></RequireRole>} />
      <Route path="/admin/tasks" element={<RequireRole role="admin"><AdminTasks /></RequireRole>} />
      <Route path="/admin/audit" element={<RequireRole role="admin"><AdminAudit /></RequireRole>} />

      <Route path="/" element={<Navigate to={currentUser ? ROLE_HOME[currentUser.role] : '/login'} replace />} />
      <Route path="*" element={<Navigate to={currentUser ? ROLE_HOME[currentUser.role] : '/login'} replace />} />
    </Routes>
  )
}
