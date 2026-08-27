import { useStore } from './StoreContext.jsx'
import { useAuth } from './AuthContext.jsx'

// One hook every page uses to read + mutate the shared demo state.
// Keeps "who did this" (the `by` actor) attached to every write, which is
// what powers the audit trail and role-aware notifications.
export function useActions() {
  const { state, dispatch, resetDemo } = useStore()
  const { currentUser } = useAuth()

  function by(overrideRole) {
    return currentUser || { id: 'system', name: 'System', role: overrideRole || 'system' }
  }

  return {
    state,
    currentUser,
    resetDemo,

    registerPatient(form) {
      dispatch({ type: 'REGISTER_PATIENT', payload: { form, by: by() } })
    },
    updatePatient(patientId, updates) {
      dispatch({ type: 'UPDATE_PATIENT', payload: { patientId, updates, by: by() } })
    },
    registerPatientAccount(patientForm, accountForm) {
      dispatch({ type: 'REGISTER_PATIENT_ACCOUNT', payload: { patientForm, accountForm } })
    },
    linkPatientAccount(patientId, accountForm) {
      dispatch({ type: 'LINK_PATIENT_ACCOUNT', payload: { patientId, accountForm } })
    },
    createAppointment(form) {
      dispatch({ type: 'CREATE_APPOINTMENT', payload: { form, by: by() } })
    },
    rescheduleAppointment(appointmentId, date, time) {
      dispatch({ type: 'RESCHEDULE_APPOINTMENT', payload: { appointmentId, date, time, by: by() } })
    },
    updateAppointmentStatus(appointmentId, status) {
      dispatch({ type: 'UPDATE_APPOINTMENT_STATUS', payload: { appointmentId, status, by: by() } })
    },
    saveConsultation(form) {
      dispatch({ type: 'SAVE_CONSULTATION', payload: { form, by: by() } })
    },
    createLabOrder(form) {
      dispatch({ type: 'CREATE_LAB_ORDER', payload: { form, by: by() } })
    },
    updateLabOrderStatus(orderId, status) {
      dispatch({ type: 'UPDATE_LAB_ORDER_STATUS', payload: { orderId, status, by: by() } })
    },
    saveLabReport(form, verify) {
      dispatch({ type: 'SAVE_LAB_REPORT', payload: { form, by: by(), verify } })
    },
    createPrescription(form) {
      dispatch({ type: 'CREATE_PRESCRIPTION', payload: { form, by: by() } })
    },
    issueMedicine(prescriptionId, items) {
      dispatch({ type: 'ISSUE_MEDICINE', payload: { prescriptionId, items, by: by() } })
    },
    addInventoryStock(form) {
      dispatch({ type: 'ADD_INVENTORY_STOCK', payload: { form, by: by() } })
    },
    createTask(form) {
      dispatch({ type: 'CREATE_TASK', payload: { form, by: by() } })
    },
    updateTaskStatus(taskId, status) {
      dispatch({ type: 'UPDATE_TASK_STATUS', payload: { taskId, status, by: by() } })
    },
    addTaskComment(taskId, text) {
      dispatch({ type: 'ADD_TASK_COMMENT', payload: { taskId, text, by: by() } })
    },
    markNotificationRead(notificationId) {
      dispatch({ type: 'MARK_NOTIFICATION_READ', payload: { notificationId } })
    },
    markAllNotificationsRead(userId) {
      dispatch({ type: 'MARK_ALL_NOTIFICATIONS_READ', payload: { userId } })
    },

    // --- Radiology (§3) ---
    createRadiologyRequest(form) {
      dispatch({ type: 'CREATE_RADIOLOGY_REQUEST', payload: { form, by: by() } })
    },
    updateRadiologyStatus(orderId, status, extra) {
      dispatch({ type: 'UPDATE_RADIOLOGY_STATUS', payload: { orderId, status, extra, by: by() } })
    },
    saveRadiologyReport(form, verify, fileIds) {
      dispatch({ type: 'SAVE_RADIOLOGY_REPORT', payload: { form, by: by(), verify, fileIds } })
    },
    addFile(file) {
      dispatch({ type: 'ADD_FILE', payload: { file, by: by() } })
    },
    removeFile(fileId) {
      dispatch({ type: 'REMOVE_FILE', payload: { fileId, by: by() } })
    },

    // --- IPD / Ward (§1B) ---
    admitPatient(form) {
      dispatch({ type: 'ADMIT_PATIENT', payload: { form, by: by() } })
    },
    dischargeAdmission(admissionId) {
      dispatch({ type: 'DISCHARGE_ADMISSION', payload: { admissionId, by: by() } })
    },
    transferAdmission(admissionId, bedId) {
      dispatch({ type: 'TRANSFER_ADMISSION', payload: { admissionId, bedId, by: by() } })
    },
    recordVitals(form) {
      dispatch({ type: 'RECORD_VITALS', payload: { form, by: by() } })
    },
    addNursingNote(form) {
      dispatch({ type: 'ADD_NURSING_NOTE', payload: { form, by: by() } })
    },

    // --- Hospital Inventory (§4) ---
    addHospitalItem(form) {
      dispatch({ type: 'ADD_HOSPITAL_ITEM', payload: { form, by: by() } })
    },
    hospitalInventoryMovement(itemId, type, quantity, extra) {
      dispatch({ type: 'HOSPITAL_INVENTORY_MOVEMENT', payload: { itemId, type, quantity, ...extra, by: by() } })
    },

    // --- Billing (§2) ---
    createBill(form) {
      dispatch({ type: 'CREATE_BILL', payload: { form, by: by() } })
    },
    recordPayment(billId, amount, method) {
      dispatch({ type: 'RECORD_PAYMENT', payload: { billId, amount, method, by: by() } })
    },

    // --- Demo Forward: role-aware simulation of the "next external event" ---
    demoForward() {
      const role = currentUser?.role
      if (role === 'doctor') {
        const pendingOrders = state.labOrders.filter(o => o.doctorId === currentUser.id && !o.notifiedLab)
        const pendingRx = state.prescriptions.filter(r => r.doctorId === currentUser.id && !r.notifiedPharmacy)
        const pendingRad = state.radiologyOrders.filter(o => o.doctorId === currentUser.id && !o.notifiedRadiology)
        if (pendingOrders.length) dispatch({ type: 'DEMO_FORWARD_NOTIFY_LAB', payload: { orderIds: pendingOrders.map(o => o.id), by: by() } })
        if (pendingRx.length) dispatch({ type: 'DEMO_FORWARD_NOTIFY_PHARMACY', payload: { prescriptionIds: pendingRx.map(r => r.id), by: by() } })
        if (pendingRad.length) dispatch({ type: 'DEMO_FORWARD_NOTIFY_RADIOLOGY', payload: { orderIds: pendingRad.map(o => o.id), by: by() } })
        if (!pendingOrders.length && !pendingRx.length && !pendingRad.length) {
          dispatch({ type: 'DEMO_FORWARD_GENERIC', payload: { userId: currentUser.id, message: 'No pending lab, radiology or pharmacy requests to send right now.', link: '/doctor', by: by(), entity: 'Doctor' } })
        }
        return
      }
      if (role === 'radiology') {
        dispatch({ type: 'DEMO_FORWARD_GENERIC', payload: { userId: currentUser.id, message: 'Imaging equipment ready — next scheduled study can proceed.', link: '/radiology', by: by(), entity: 'Radiology' } })
        return
      }
      if (role === 'nursing') {
        dispatch({ type: 'DEMO_FORWARD_GENERIC', payload: { userId: currentUser.id, message: 'Doctor has placed a new order for one of your ward patients.', link: '/nursing/ipd', by: by(), entity: 'Nursing' } })
        return
      }
      if (role === 'billing') {
        dispatch({ type: 'DEMO_FORWARD_GENERIC', payload: { userId: currentUser.id, message: 'A completed visit is ready for invoicing.', link: '/billing', by: by(), entity: 'Billing' } })
        return
      }
      if (role === 'receptionist') {
        dispatch({ type: 'DEMO_FORWARD_NEW_APPOINTMENT_REQUEST', payload: {} })
        return
      }
      if (role === 'lab') {
        dispatch({ type: 'DEMO_FORWARD_NEW_STAT_LAB_ORDER', payload: {} })
        return
      }
      if (role === 'pharmacist') {
        const pendingRx = state.prescriptions.filter(r => !r.notifiedPharmacy)
        if (pendingRx.length) {
          dispatch({ type: 'DEMO_FORWARD_NOTIFY_PHARMACY', payload: { prescriptionIds: pendingRx.map(r => r.id), by: by() } })
        } else {
          dispatch({ type: 'DEMO_FORWARD_GENERIC', payload: { userId: currentUser.id, message: 'No new prescriptions waiting right now.', link: '/pharmacy', by: by(), entity: 'Pharmacy' } })
        }
        return
      }
      if (role === 'patient') {
        dispatch({ type: 'DEMO_FORWARD_GENERIC', payload: { userId: currentUser.id, message: 'Your follow-up has been scheduled. Check your appointments.', link: '/patient', by: by(), entity: 'Patient' } })
        return
      }
      if (role === 'worker') {
        dispatch({ type: 'DEMO_FORWARD_NEW_TASK', payload: { by: by() } })
        return
      }
      if (role === 'admin') {
        dispatch({ type: 'DEMO_FORWARD_GENERIC', payload: { userId: 'U-ADMIN-1', message: 'Stock variance detected in pharmacy inventory audit.', link: '/admin', by: by(), entity: 'System' } })
        return
      }
    },
  }
}
