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
import ReceptionRegistration from './pages/reception/Registration.jsx'
import ReceptionTasks from './pages/reception/Tasks.jsx'

import DoctorDashboard from './pages/doctor/Dashboard.jsx'
import DoctorAppointments from './pages/doctor/Appointments.jsx'
import DoctorPatients from './pages/doctor/Patients.jsx'
import DoctorPatientRecord from './pages/doctor/PatientRecord.jsx'
import DoctorLab from './pages/doctor/Lab.jsx'
import DoctorRadiology from './pages/doctor/Radiology.jsx'
import DoctorPrescriptions from './pages/doctor/Prescriptions.jsx'
import DoctorFollowUps from './pages/doctor/FollowUps.jsx'
import DoctorTasks from './pages/doctor/Tasks.jsx'

import LabDashboard from './pages/lab/Dashboard.jsx'
import LabOrdersList from './pages/lab/OrdersList.jsx'
import LabOrderDetail from './pages/lab/OrderDetail.jsx'
import LabReports from './pages/lab/Reports.jsx'
import LabPatients from './pages/lab/Patients.jsx'
import LabTasks from './pages/lab/Tasks.jsx'

import PharmacyDashboard from './pages/pharmacy/Dashboard.jsx'
import PharmacyPrescriptionsList from './pages/pharmacy/PrescriptionsList.jsx'
import PharmacyPrescriptionDetail from './pages/pharmacy/PrescriptionDetail.jsx'
import PharmacyInventory from './pages/pharmacy/Inventory.jsx'
import PharmacyMedicineIssues from './pages/pharmacy/MedicineIssues.jsx'
import PharmacyInventoryHistory from './pages/pharmacy/InventoryHistory.jsx'
import PharmacyPatients from './pages/pharmacy/Patients.jsx'
import PharmacyTasks from './pages/pharmacy/Tasks.jsx'

import RadiologyDashboard from './pages/radiology/Dashboard.jsx'
import RadiologyRequests from './pages/radiology/Requests.jsx'
import RadiologyImaging from './pages/radiology/Imaging.jsx'
import RadiologyRequestDetail from './pages/radiology/RequestDetail.jsx'
import RadiologyReports from './pages/radiology/Reports.jsx'
import RadiologyFiles from './pages/radiology/Files.jsx'
import RadiologyTasks from './pages/radiology/Tasks.jsx'

import NursingDashboard from './pages/nursing/Dashboard.jsx'
import NursingOPD from './pages/nursing/OPD.jsx'
import NursingIPD from './pages/nursing/IPD.jsx'
import NursingIPDPatientDetail from './pages/nursing/IPDPatientDetail.jsx'
import NursingWard from './pages/nursing/Ward.jsx'
import NursingPatients from './pages/nursing/Patients.jsx'
import NursingTasks from './pages/nursing/Tasks.jsx'

import BillingDashboard from './pages/billing/Dashboard.jsx'
import BillingBills from './pages/billing/Bills.jsx'
import BillingBillDetail from './pages/billing/BillDetail.jsx'
import BillingPayments from './pages/billing/Payments.jsx'
import BillingPatients from './pages/billing/Patients.jsx'
import BillingTransactions from './pages/billing/Transactions.jsx'
import BillingTasks from './pages/billing/Tasks.jsx'

import PatientDashboard from './pages/patient/Dashboard.jsx'
import PatientHistory from './pages/patient/History.jsx'
import PatientReports from './pages/patient/Reports.jsx'
import PatientPrescriptions from './pages/patient/Prescriptions.jsx'
import PatientAppointments from './pages/patient/Appointments.jsx'
import PatientBookAppointment from './pages/patient/BookAppointment.jsx'
import PatientFollowUps from './pages/patient/FollowUps.jsx'
import PatientProfile from './pages/patient/Profile.jsx'
import PatientBilling from './pages/patient/Billing.jsx'

import WorkerDashboard from './pages/worker/Dashboard.jsx'

import AdminDashboard from './pages/admin/Dashboard.jsx'
import AdminUsers from './pages/admin/Users.jsx'
import AdminRolesPermissions from './pages/admin/RolesPermissions.jsx'
import AdminPatients from './pages/admin/Patients.jsx'
import AdminPatientActivity from './pages/admin/PatientActivity.jsx'
import AdminAppointments from './pages/admin/Appointments.jsx'
import AdminWorkflow from './pages/admin/Workflow.jsx'
import AdminTasks from './pages/admin/Tasks.jsx'
import AdminAudit from './pages/admin/Audit.jsx'
import AdminHospitalInventory from './pages/admin/HospitalInventory.jsx'
import AdminReports from './pages/admin/Reports.jsx'
import AdminSettings from './pages/admin/Settings.jsx'

export default function App() {
  const { currentUser, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-base">
        <div className="w-8 h-8 rounded-full border-2 border-brand/30 border-t-brand animate-spin" aria-label="Loading" />
      </div>
    )
  }

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<PatientRegister />} />

      {/* Reception */}
      <Route path="/reception" element={<RequireRole role="receptionist"><ReceptionDashboard /></RequireRole>} />
      <Route path="/reception/patients" element={<RequireRole role="receptionist"><ReceptionPatientList /></RequireRole>} />
      <Route path="/reception/patients/:id" element={<RequireRole role="receptionist"><ReceptionPatientProfile /></RequireRole>} />
      <Route path="/reception/appointments" element={<RequireRole role="receptionist"><ReceptionAppointments /></RequireRole>} />
      <Route path="/reception/registration" element={<RequireRole role="receptionist"><ReceptionRegistration /></RequireRole>} />
      <Route path="/reception/tasks" element={<RequireRole role="receptionist"><ReceptionTasks /></RequireRole>} />

      {/* Doctor */}
      <Route path="/doctor" element={<RequireRole role="doctor"><DoctorDashboard /></RequireRole>} />
      <Route path="/doctor/appointments" element={<RequireRole role="doctor"><DoctorAppointments /></RequireRole>} />
      <Route path="/doctor/patients" element={<RequireRole role="doctor"><DoctorPatients /></RequireRole>} />
      <Route path="/doctor/patients/:id" element={<RequireRole role="doctor"><DoctorPatientRecord /></RequireRole>} />
      <Route path="/doctor/lab" element={<RequireRole role="doctor"><DoctorLab /></RequireRole>} />
      <Route path="/doctor/radiology" element={<RequireRole role="doctor"><DoctorRadiology /></RequireRole>} />
      <Route path="/doctor/prescriptions" element={<RequireRole role="doctor"><DoctorPrescriptions /></RequireRole>} />
      <Route path="/doctor/follow-ups" element={<RequireRole role="doctor"><DoctorFollowUps /></RequireRole>} />
      <Route path="/doctor/tasks" element={<RequireRole role="doctor"><DoctorTasks /></RequireRole>} />

      {/* Laboratory */}
      <Route path="/lab" element={<RequireRole role="lab"><LabDashboard /></RequireRole>} />
      <Route path="/lab/orders" element={<RequireRole role="lab"><LabOrdersList /></RequireRole>} />
      <Route path="/lab/orders/:orderId" element={<RequireRole role="lab"><LabOrderDetail /></RequireRole>} />
      <Route path="/lab/reports" element={<RequireRole role="lab"><LabReports /></RequireRole>} />
      <Route path="/lab/patients" element={<RequireRole role="lab"><LabPatients /></RequireRole>} />
      <Route path="/lab/tasks" element={<RequireRole role="lab"><LabTasks /></RequireRole>} />

      {/* Pharmacy */}
      <Route path="/pharmacy" element={<RequireRole role="pharmacist"><PharmacyDashboard /></RequireRole>} />
      <Route path="/pharmacy/prescriptions" element={<RequireRole role="pharmacist"><PharmacyPrescriptionsList /></RequireRole>} />
      <Route path="/pharmacy/prescriptions/:id" element={<RequireRole role="pharmacist"><PharmacyPrescriptionDetail /></RequireRole>} />
      <Route path="/pharmacy/inventory" element={<RequireRole role="pharmacist"><PharmacyInventory /></RequireRole>} />
      <Route path="/pharmacy/medicine-issues" element={<RequireRole role="pharmacist"><PharmacyMedicineIssues /></RequireRole>} />
      <Route path="/pharmacy/inventory-history" element={<RequireRole role="pharmacist"><PharmacyInventoryHistory /></RequireRole>} />
      <Route path="/pharmacy/patients" element={<RequireRole role="pharmacist"><PharmacyPatients /></RequireRole>} />
      <Route path="/pharmacy/tasks" element={<RequireRole role="pharmacist"><PharmacyTasks /></RequireRole>} />

      {/* Radiology */}
      <Route path="/radiology" element={<RequireRole role="radiology"><RadiologyDashboard /></RequireRole>} />
      <Route path="/radiology/requests" element={<RequireRole role="radiology"><RadiologyRequests /></RequireRole>} />
      <Route path="/radiology/requests/:orderId" element={<RequireRole role="radiology"><RadiologyRequestDetail /></RequireRole>} />
      <Route path="/radiology/imaging" element={<RequireRole role="radiology"><RadiologyImaging /></RequireRole>} />
      <Route path="/radiology/reports" element={<RequireRole role="radiology"><RadiologyReports /></RequireRole>} />
      <Route path="/radiology/files" element={<RequireRole role="radiology"><RadiologyFiles /></RequireRole>} />
      <Route path="/radiology/tasks" element={<RequireRole role="radiology"><RadiologyTasks /></RequireRole>} />

      {/* Nursing / Ward Staff */}
      <Route path="/nursing" element={<RequireRole role="nursing"><NursingDashboard /></RequireRole>} />
      <Route path="/nursing/opd" element={<RequireRole role="nursing"><NursingOPD /></RequireRole>} />
      <Route path="/nursing/ipd" element={<RequireRole role="nursing"><NursingIPD /></RequireRole>} />
      <Route path="/nursing/ipd/:admissionId" element={<RequireRole role="nursing"><NursingIPDPatientDetail /></RequireRole>} />
      <Route path="/nursing/ward" element={<RequireRole role="nursing"><NursingWard /></RequireRole>} />
      <Route path="/nursing/patients" element={<RequireRole role="nursing"><NursingPatients /></RequireRole>} />
      <Route path="/nursing/tasks" element={<RequireRole role="nursing"><NursingTasks /></RequireRole>} />

      {/* Billing */}
      <Route path="/billing" element={<RequireRole role="billing"><BillingDashboard /></RequireRole>} />
      <Route path="/billing/bills" element={<RequireRole role="billing"><BillingBills /></RequireRole>} />
      <Route path="/billing/bills/:id" element={<RequireRole role="billing"><BillingBillDetail /></RequireRole>} />
      <Route path="/billing/payments" element={<RequireRole role="billing"><BillingPayments /></RequireRole>} />
      <Route path="/billing/patients" element={<RequireRole role="billing"><BillingPatients /></RequireRole>} />
      <Route path="/billing/transactions" element={<RequireRole role="billing"><BillingTransactions /></RequireRole>} />
      <Route path="/billing/tasks" element={<RequireRole role="billing"><BillingTasks /></RequireRole>} />

      {/* Patient */}
      <Route path="/patient" element={<RequireRole role="patient"><PatientDashboard /></RequireRole>} />
      <Route path="/patient/appointments" element={<RequireRole role="patient"><PatientAppointments /></RequireRole>} />
      <Route path="/patient/book" element={<RequireRole role="patient"><PatientBookAppointment /></RequireRole>} />
      <Route path="/patient/history" element={<RequireRole role="patient"><PatientHistory /></RequireRole>} />
      <Route path="/patient/reports" element={<RequireRole role="patient"><PatientReports /></RequireRole>} />
      <Route path="/patient/prescriptions" element={<RequireRole role="patient"><PatientPrescriptions /></RequireRole>} />
      <Route path="/patient/follow-ups" element={<RequireRole role="patient"><PatientFollowUps /></RequireRole>} />
      <Route path="/patient/billing" element={<RequireRole role="patient"><PatientBilling /></RequireRole>} />
      <Route path="/patient/profile" element={<RequireRole role="patient"><PatientProfile /></RequireRole>} />

      {/* Worker */}
      <Route path="/worker" element={<RequireRole role="worker"><WorkerDashboard /></RequireRole>} />

      {/* Admin */}
      <Route path="/admin" element={<RequireRole role="admin"><AdminDashboard /></RequireRole>} />
      <Route path="/admin/users" element={<RequireRole role="admin" permission="users.view"><AdminUsers /></RequireRole>} />
      <Route path="/admin/roles-permissions" element={<RequireRole role="admin" permission="permissions.view"><AdminRolesPermissions /></RequireRole>} />
      <Route path="/admin/patients" element={<RequireRole role="admin"><AdminPatients /></RequireRole>} />
      <Route path="/admin/patients/:id" element={<RequireRole role="admin"><AdminPatientActivity /></RequireRole>} />
      <Route path="/admin/appointments" element={<RequireRole role="admin"><AdminAppointments /></RequireRole>} />
      <Route path="/admin/workflow" element={<RequireRole role="admin"><AdminWorkflow /></RequireRole>} />
      <Route path="/admin/tasks" element={<RequireRole role="admin"><AdminTasks /></RequireRole>} />
      <Route path="/admin/audit" element={<RequireRole role="admin"><AdminAudit /></RequireRole>} />
      <Route path="/admin/inventory" element={<RequireRole role="admin"><AdminHospitalInventory /></RequireRole>} />
      {/* Issue 5 — Admin already holds pharmacy.inventory.view (and every
          other permission) server-side by default; this was purely a
          missing frontend route/nav entry. Reuses the same real Pharmacy
          Inventory screen the pharmacist role uses — no admin-specific
          duplicate, no mock data. */}
      <Route path="/admin/pharmacy-inventory" element={<RequireRole role="admin" permission="pharmacy.inventory.view"><PharmacyInventory /></RequireRole>} />
      <Route path="/admin/reports" element={<RequireRole role="admin"><AdminReports /></RequireRole>} />
      <Route path="/admin/settings" element={<RequireRole role="admin"><AdminSettings /></RequireRole>} />

      <Route path="/" element={<Navigate to={currentUser ? ROLE_HOME[currentUser.role] : '/login'} replace />} />
      <Route path="*" element={<Navigate to={currentUser ? ROLE_HOME[currentUser.role] : '/login'} replace />} />
    </Routes>
  )
}
