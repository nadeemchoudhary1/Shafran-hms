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

    // --- Demo Forward: role-aware simulation of the "next external event" ---
    demoForward() {
      const role = currentUser?.role
      if (role === 'doctor') {
        const pendingOrders = state.labOrders.filter(o => o.doctorId === currentUser.id && !o.notifiedLab)
        const pendingRx = state.prescriptions.filter(r => r.doctorId === currentUser.id && !r.notifiedPharmacy)
        if (pendingOrders.length) dispatch({ type: 'DEMO_FORWARD_NOTIFY_LAB', payload: { orderIds: pendingOrders.map(o => o.id), by: by() } })
        if (pendingRx.length) dispatch({ type: 'DEMO_FORWARD_NOTIFY_PHARMACY', payload: { prescriptionIds: pendingRx.map(r => r.id), by: by() } })
        if (!pendingOrders.length && !pendingRx.length) {
          dispatch({ type: 'DEMO_FORWARD_GENERIC', payload: { userId: currentUser.id, message: 'No pending lab or pharmacy requests to send right now.', link: '/doctor', by: by(), entity: 'Doctor' } })
        }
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
