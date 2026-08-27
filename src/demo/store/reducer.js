import { nextMrn, uid } from '../../utils/ids.js'
import { nowISO } from '../../utils/dates.js'
import { inventoryStatus } from '../data/inventory.js'

function pushNotification(state, userId, message, link) {
  const n = { id: `NTF-${uid()}`, userId, message, createdAt: nowISO(), read: false, link }
  return [n, ...state.notifications]
}

function pushAudit(state, action, entity, entityId, by, byRole, details) {
  const a = { id: `AUD-${uid()}`, action, entity, entityId, by, byRole, at: nowISO(), details }
  return [a, ...state.auditLogs]
}

function pushInventoryTxn(state, { medicineId, medicine, batch, type, quantity, previousStock, newStock, performedBy, patientId }) {
  const t = { id: `TXN-${uid()}`, medicineId, medicine, batch, type, quantity, previousStock, newStock, performedBy, patientId: patientId || null, at: nowISO() }
  return [t, ...state.inventoryTransactions]
}

// Resolves a patient's login account id (if any) so notifications reach a
// patient regardless of whether they were reception-registered (no login) or
// self-registered (dynamic account in state.accounts). SH-000001 is the
// seeded demo patient with a static account in users.js.
function patientAccountId(state, patientId) {
  if (patientId === 'SH-000001') return 'U-PAT-1'
  return state.accounts.find(a => a.patientId === patientId)?.id || null
}

export function reducer(state, action) {
  switch (action.type) {
    case 'HYDRATE':
      return action.payload

    case 'REGISTER_PATIENT': {
      const { form, by } = action.payload
      const id = nextMrn()
      const patient = {
        id, ...form, registeredBy: by.id, registeredAt: nowISO(), status: 'Active',
      }
      return {
        ...state,
        patients: [patient, ...state.patients],
        notifications: pushNotification(state, 'U-ADMIN-1', `New patient registered: ${patient.name} (${id}).`, '/admin/patients'),
        auditLogs: pushAudit(state, 'Patient Created', 'Patient', id, by.name, by.role),
      }
    }

    // Patient self-registration — creates a fresh MRN + patient profile AND a
    // separate login account linked to it. See blueprint §5: account and
    // profile are deliberately distinct records.
    case 'REGISTER_PATIENT_ACCOUNT': {
      const { patientForm, accountForm } = action.payload
      const patientId = nextMrn()
      const patient = {
        id: patientId, ...patientForm, referredBy: 'Self (Online)',
        registeredBy: 'self', registeredAt: nowISO(), status: 'Active',
      }
      const accountId = `U-PAT-${uid()}`
      const account = {
        id: accountId, role: 'patient', name: patientForm.name,
        email: accountForm.email, phone: patientForm.phone, password: accountForm.password,
        initials: patientForm.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase(),
        title: 'Patient', patientId,
      }
      return {
        ...state,
        patients: [patient, ...state.patients],
        accounts: [account, ...state.accounts],
        notifications: pushNotification(state, 'U-ADMIN-1', `New patient self-registered: ${patient.name} (${patientId}).`, '/admin/patients'),
        auditLogs: pushAudit(state, 'Patient Self-Registered', 'Patient', patientId, patient.name, 'patient'),
      }
    }

    // "Use Existing Patient" path — links a new login account to an already
    // existing patient profile instead of minting a duplicate MRN.
    case 'LINK_PATIENT_ACCOUNT': {
      const { patientId, accountForm } = action.payload
      const patient = state.patients.find(p => p.id === patientId)
      const accountId = `U-PAT-${uid()}`
      const account = {
        id: accountId, role: 'patient', name: patient.name,
        email: accountForm.email, phone: accountForm.phone || patient.phone, password: accountForm.password,
        initials: patient.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase(),
        title: 'Patient', patientId,
      }
      return {
        ...state,
        accounts: [account, ...state.accounts],
        auditLogs: pushAudit(state, 'Patient Account Linked', 'Patient', patientId, patient.name, 'patient'),
      }
    }

    case 'UPDATE_PATIENT': {
      const { patientId, updates, by } = action.payload
      return {
        ...state,
        patients: state.patients.map(p => p.id === patientId ? { ...p, ...updates } : p),
        auditLogs: pushAudit(state, 'Patient Updated', 'Patient', patientId, by.name, by.role),
      }
    }

    case 'CREATE_APPOINTMENT': {
      const { form, by } = action.payload
      const id = `APT-${uid()}`
      const appt = {
        id, status: 'Requested', createdBy: by.id, createdAt: nowISO(),
        scheduledAt: `${form.date}T${form.time}:00`, ...form,
      }
      const doctor = state.doctors.find(d => d.id === appt.doctorId)
      const patient = state.patients.find(p => p.id === appt.patientId)
      let notifications = pushNotification(state, appt.doctorId, `New patient appointment received for ${appt.date} ${appt.time}.`, '/doctor')
      if (by.role === 'patient') {
        notifications = pushNotification({ ...state, notifications }, 'U-RECEP-1', `New self-booked appointment request from ${patient?.name || 'a patient'} for ${appt.date} ${appt.time}.`, '/reception/appointments')
      }
      return {
        ...state,
        appointments: [appt, ...state.appointments],
        notifications,
        auditLogs: pushAudit(state, 'Appointment Created', 'Appointment', id, by.name, by.role, { doctor: doctor?.name }),
      }
    }

    case 'RESCHEDULE_APPOINTMENT': {
      const { appointmentId, date, time, by } = action.payload
      const appt = state.appointments.find(a => a.id === appointmentId)
      const patient = state.patients.find(p => p.id === appt?.patientId)
      let notifications = state.notifications
      if (patient) {
        const acct = state.accounts.find(a => a.patientId === patient.id)
        if (acct) notifications = pushNotification(state, acct.id, `Your appointment was rescheduled to ${date} ${time}.`, '/patient/appointments')
      }
      return {
        ...state,
        appointments: state.appointments.map(a => a.id === appointmentId ? { ...a, date, time, scheduledAt: `${date}T${time}:00`, status: 'Confirmed' } : a),
        notifications,
        auditLogs: pushAudit(state, 'Appointment Rescheduled', 'Appointment', appointmentId, by.name, by.role, { date, time }),
      }
    }

    case 'UPDATE_APPOINTMENT_STATUS': {
      const { appointmentId, status, by } = action.payload
      const appt = state.appointments.find(a => a.id === appointmentId)
      let notifications = state.notifications
      const patient = state.patients.find(p => p.id === appt?.patientId)
      if (patient) {
        const patientUserId = patientAccountId(state, patient.id)
        if (patientUserId) {
          notifications = pushNotification(state, patientUserId, `Your appointment status changed to "${status}".`, '/patient')
        }
      }
      return {
        ...state,
        appointments: state.appointments.map(a => a.id === appointmentId ? { ...a, status } : a),
        notifications,
        auditLogs: pushAudit(state, 'Appointment Updated', 'Appointment', appointmentId, by.name, by.role, { status }),
      }
    }

    case 'SAVE_CONSULTATION': {
      const { form, by } = action.payload
      const existing = state.consultations.find(c => c.id === form.id)
      let consultations
      let id = form.id
      if (existing) {
        consultations = state.consultations.map(c => c.id === form.id ? { ...c, ...form, updatedAt: nowISO() } : c)
      } else {
        id = `CON-${uid()}`
        consultations = [{ ...form, id, createdAt: nowISO(), updatedAt: nowISO() }, ...state.consultations]
      }
      let appointments = state.appointments
      if (form.appointmentId) {
        appointments = state.appointments.map(a => a.id === form.appointmentId
          ? { ...a, status: form.status === 'Completed' ? 'Completed' : 'In Consultation' }
          : a)
      }
      return {
        ...state,
        consultations, appointments,
        auditLogs: pushAudit(state, form.status === 'Completed' ? 'Consultation Completed' : 'Consultation Saved', 'Consultation', id, by.name, by.role),
      }
    }

    case 'CREATE_LAB_ORDER': {
      const { form, by } = action.payload
      const id = `LAB-${uid()}`
      const order = { ...form, id, status: 'Pending', createdAt: nowISO(), notifiedLab: false }
      return {
        ...state,
        labOrders: [order, ...state.labOrders],
        auditLogs: pushAudit(state, 'Lab Order Created', 'LabOrder', id, by.name, by.role),
      }
    }

    case 'UPDATE_LAB_ORDER_STATUS': {
      const { orderId, status, by } = action.payload
      return {
        ...state,
        labOrders: state.labOrders.map(o => o.id === orderId ? { ...o, status } : o),
        auditLogs: pushAudit(state, `Lab Order: ${status}`, 'LabOrder', orderId, by.name, by.role),
      }
    }

    case 'SAVE_LAB_REPORT': {
      const { form, by, verify } = action.payload
      const existing = state.labReports.find(r => r.labOrderId === form.labOrderId)
      let id = existing?.id || `REP-${uid()}`
      const status = verify ? 'Verified' : 'Result Entered'
      let labReports
      if (existing) {
        labReports = state.labReports.map(r => r.id === id ? { ...r, ...form, status, verifiedAt: verify ? nowISO() : r.verifiedAt } : r)
      } else {
        labReports = [{ ...form, id, status, createdAt: nowISO(), verifiedAt: verify ? nowISO() : null }, ...state.labReports]
      }
      const labOrders = state.labOrders.map(o => o.id === form.labOrderId ? { ...o, status } : o)
      let notifications = state.notifications
      if (verify) {
        const order = state.labOrders.find(o => o.id === form.labOrderId)
        if (order) {
          notifications = pushNotification(state, order.doctorId, `Lab report (${order.test}) is ready.`, '/doctor')
          const patient = state.patients.find(p => p.id === order.patientId)
          const patientUserId = patient && patientAccountId(state, patient.id)
          if (patientUserId) {
            notifications = pushNotification({ ...state, notifications }, patientUserId, `Your ${order.test} report is ready.`, '/patient')
          }
        }
      }
      return {
        ...state, labReports, labOrders, notifications,
        auditLogs: pushAudit(state, verify ? 'Lab Report Verified' : 'Lab Result Entered', 'LabReport', id, by.name, by.role),
      }
    }

    case 'CREATE_PRESCRIPTION': {
      const { form, by } = action.payload
      const id = `RX-${uid()}`
      const rx = { ...form, id, status: 'Pending', createdAt: nowISO(), notifiedPharmacy: false }
      return {
        ...state,
        prescriptions: [rx, ...state.prescriptions],
        auditLogs: pushAudit(state, 'Prescription Created', 'Prescription', id, by.name, by.role),
      }
    }

    case 'ISSUE_MEDICINE': {
      const { prescriptionId, items, by } = action.payload
      const rx = state.prescriptions.find(r => r.id === prescriptionId)
      const issueId = `ISS-${uid()}`
      const issue = { id: issueId, prescriptionId, patientId: rx.patientId, items, issuedBy: by.id, issuedAt: nowISO() }
      let inventoryTransactions = state.inventoryTransactions
      const inventory = state.inventory.map(inv => {
        const issuedItem = items.find(i => i.medicineId === inv.medicineId && i.batch === inv.batch)
        if (issuedItem) {
          const newStock = Math.max(0, inv.stock - issuedItem.quantity)
          inventoryTransactions = pushInventoryTxn({ ...state, inventoryTransactions }, {
            medicineId: inv.medicineId, medicine: inv.medicine, batch: inv.batch, type: 'Medicine Issued',
            quantity: -issuedItem.quantity, previousStock: inv.stock, newStock, performedBy: by.id, patientId: rx.patientId,
          })
          return { ...inv, stock: newStock }
        }
        return inv
      })
      const allIssuedQty = {}
      state.medicineIssues.filter(i => i.prescriptionId === prescriptionId).concat([issue]).forEach(i => {
        i.items.forEach(it => { allIssuedQty[it.medicineId] = (allIssuedQty[it.medicineId] || 0) + it.quantity })
      })
      const fullyIssued = rx.medicines.every(m => (allIssuedQty[m.medicineId] || 0) >= m.quantity)
      const prescriptions = state.prescriptions.map(r => r.id === prescriptionId
        ? { ...r, status: fullyIssued ? 'Issued' : 'Partially Issued' }
        : r)
      let notifications = state.notifications
      const patientUserId = patientAccountId(state, rx.patientId)
      if (patientUserId) {
        notifications = pushNotification(state, patientUserId, 'Your medicine has been issued at the pharmacy counter.', '/patient')
      }
      return {
        ...state,
        medicineIssues: [issue, ...state.medicineIssues],
        inventory, inventoryTransactions, prescriptions, notifications,
        auditLogs: pushAudit(state, 'Medicine Issued', 'Prescription', prescriptionId, by.name, by.role, { items }),
      }
    }

    // Adds a new batch, or tops up an existing batch of the same medicine +
    // batch number. See blueprint §22.
    case 'ADD_INVENTORY_STOCK': {
      const { form, by } = action.payload
      const { quantity, medicineId: formMedicineId, ...details } = form
      const existing = state.inventory.find(i => i.medicineId === formMedicineId && i.batch === form.batch)
      const qty = Number(quantity) || 0
      let inventory
      let medicineId = formMedicineId
      if (existing) {
        inventory = state.inventory.map(i => i.id === existing.id ? { ...i, ...details, stock: i.stock + qty, lastUpdated: nowISO() } : i)
      } else {
        medicineId = formMedicineId || `MED-${uid()}`
        const item = { id: `INV-${uid()}`, ...details, medicineId, stock: qty, lastUpdated: nowISO() }
        inventory = [item, ...state.inventory]
      }
      const previousStock = existing?.stock || 0
      const inventoryTransactions = pushInventoryTxn(state, {
        medicineId, medicine: form.medicine, batch: form.batch, type: 'Stock Added',
        quantity: qty, previousStock, newStock: previousStock + qty, performedBy: by.id,
      })
      return {
        ...state,
        inventory, inventoryTransactions,
        notifications: pushNotification(state, 'U-ADMIN-1', `${form.medicine} (batch ${form.batch}) stock added: +${qty} units.`, '/admin'),
        auditLogs: pushAudit(state, 'Stock Added', 'Inventory', existing?.id || medicineId, by.name, by.role, { medicine: form.medicine, quantity: qty }),
      }
    }

    case 'CREATE_TASK': {
      const { form, by } = action.payload
      const id = `TSK-${uid()}`
      const task = { ...form, id, status: 'Pending', createdBy: by.id, createdAt: nowISO(), comments: [] }
      return {
        ...state,
        tasks: [task, ...state.tasks],
        notifications: pushNotification(state, task.assignedTo, `New task assigned: "${task.title}".`, '/worker'),
        auditLogs: pushAudit(state, 'Task Created', 'Task', id, by.name, by.role),
      }
    }

    case 'UPDATE_TASK_STATUS': {
      const { taskId, status, by } = action.payload
      const task = state.tasks.find(t => t.id === taskId)
      let notifications = state.notifications
      if (task) {
        notifications = pushNotification(state, task.createdBy, `Task "${task.title}" is now "${status}".`, '/admin/tasks')
      }
      return {
        ...state,
        tasks: state.tasks.map(t => t.id === taskId ? { ...t, status } : t),
        notifications,
        auditLogs: pushAudit(state, `Task ${status}`, 'Task', taskId, by.name, by.role),
      }
    }

    case 'ADD_TASK_COMMENT': {
      const { taskId, text, by } = action.payload
      return {
        ...state,
        tasks: state.tasks.map(t => t.id === taskId
          ? { ...t, comments: [...(t.comments || []), { by: by.id, byName: by.name, at: nowISO(), text }] }
          : t),
      }
    }

    case 'MARK_NOTIFICATION_READ': {
      const { notificationId } = action.payload
      return {
        ...state,
        notifications: state.notifications.map(n => n.id === notificationId ? { ...n, read: true } : n),
      }
    }

    case 'MARK_ALL_NOTIFICATIONS_READ': {
      const { userId } = action.payload
      return {
        ...state,
        notifications: state.notifications.map(n => n.userId === userId ? { ...n, read: true } : n),
      }
    }

    case 'DEMO_FORWARD_NOTIFY_LAB': {
      const { orderIds, by } = action.payload
      const labOrders = state.labOrders.map(o => orderIds.includes(o.id) ? { ...o, notifiedLab: true } : o)
      let notifications = state.notifications
      orderIds.forEach(() => {
        notifications = pushNotification({ ...state, notifications }, 'U-LAB-1', 'New investigation request received from Doctor.', '/lab')
      })
      return {
        ...state, labOrders, notifications,
        auditLogs: pushAudit(state, 'Demo Forward: Lab Notified', 'LabOrder', orderIds.join(','), by.name, by.role),
      }
    }

    case 'DEMO_FORWARD_NOTIFY_PHARMACY': {
      const { prescriptionIds, by } = action.payload
      const prescriptions = state.prescriptions.map(p => prescriptionIds.includes(p.id) ? { ...p, notifiedPharmacy: true } : p)
      let notifications = state.notifications
      prescriptionIds.forEach(() => {
        notifications = pushNotification({ ...state, notifications }, 'U-PHARM-1', 'New prescription received from Doctor.', '/pharmacy')
      })
      return {
        ...state, prescriptions, notifications,
        auditLogs: pushAudit(state, 'Demo Forward: Pharmacy Notified', 'Prescription', prescriptionIds.join(','), by.name, by.role),
      }
    }

    case 'DEMO_FORWARD_GENERIC': {
      const { userId, message, link, by, entity } = action.payload
      return {
        ...state,
        notifications: pushNotification(state, userId, message, link),
        auditLogs: pushAudit(state, 'Demo Forward Event', entity || 'System', '-', by.name, by.role, { message }),
      }
    }

    case 'DEMO_FORWARD_NEW_TASK': {
      const { by } = action.payload
      const id = `TSK-${uid()}`
      const templates = [
        { title: 'Transport patient to Radiology', description: 'Escort patient from Ward 2 to Radiology for scheduled scan.', department: 'Radiology', priority: 'Medium' },
        { title: 'Restock PPE in Emergency Ward', description: 'Emergency ward is low on gloves and masks.', department: 'Housekeeping', priority: 'High' },
        { title: 'Collect lab samples from Ward 1', description: 'Pick up morning blood samples and deliver to laboratory.', department: 'Laboratory', priority: 'Medium' },
      ]
      const t = templates[Math.floor(Math.random() * templates.length)]
      const task = { id, ...t, assignedTo: 'U-WORK-1', dueDate: new Date().toISOString().slice(0, 10), status: 'Pending', createdBy: 'U-ADMIN-1', createdAt: nowISO(), comments: [] }
      return {
        ...state,
        tasks: [task, ...state.tasks],
        notifications: pushNotification(state, 'U-WORK-1', `New task assigned: "${task.title}".`, '/worker'),
        auditLogs: pushAudit(state, 'Demo Forward: New Task Assigned', 'Task', id, 'System', 'admin'),
      }
    }

    case 'DEMO_FORWARD_NEW_APPOINTMENT_REQUEST': {
      const patients = state.patients
      const p = patients[Math.floor(Math.random() * patients.length)]
      const doctor = state.doctors[Math.floor(Math.random() * state.doctors.length)]
      const id = `APT-${uid()}`
      const d = new Date()
      d.setDate(d.getDate() + 1)
      const appt = {
        id, patientId: p.id, doctorId: doctor.id, department: doctor.department || p.department,
        date: d.toISOString().slice(0, 10), time: '10:00', status: 'Requested',
        reason: 'Requested via call center', createdBy: 'system', createdAt: nowISO(),
        scheduledAt: `${d.toISOString().slice(0, 10)}T10:00:00`,
      }
      return {
        ...state,
        appointments: [appt, ...state.appointments],
        notifications: pushNotification(state, 'U-RECEP-1', `New appointment request from ${p.name} via call center.`, '/reception/appointments'),
        auditLogs: pushAudit(state, 'Demo Forward: New Appointment Request', 'Appointment', id, 'System', 'receptionist'),
      }
    }

    case 'DEMO_FORWARD_NEW_STAT_LAB_ORDER': {
      const patients = state.patients
      const p = patients[Math.floor(Math.random() * patients.length)]
      const id = `LAB-${uid()}`
      const order = { id, patientId: p.id, doctorId: p.doctorId, test: 'STAT Electrolytes', priority: 'STAT', notes: 'Requested urgently from the ward.', status: 'Pending', createdAt: nowISO(), notifiedLab: true }
      return {
        ...state,
        labOrders: [order, ...state.labOrders],
        notifications: pushNotification(state, 'U-LAB-1', `STAT test requested for ${p.name}.`, '/lab'),
        auditLogs: pushAudit(state, 'Demo Forward: STAT Lab Order', 'LabOrder', id, 'System', 'lab'),
      }
    }

    // ===== Radiology (§3) =====
    case 'CREATE_RADIOLOGY_REQUEST': {
      const { form, by } = action.payload
      const id = `RAD-${uid()}`
      const order = { ...form, id, status: 'Pending', createdAt: nowISO(), notifiedRadiology: false }
      return {
        ...state,
        radiologyOrders: [order, ...state.radiologyOrders],
        auditLogs: pushAudit(state, 'Radiology Request Created', 'RadiologyOrder', id, by.name, by.role),
      }
    }

    case 'UPDATE_RADIOLOGY_STATUS': {
      const { orderId, status, extra, by } = action.payload
      return {
        ...state,
        radiologyOrders: state.radiologyOrders.map(o => o.id === orderId ? { ...o, status, ...extra } : o),
        auditLogs: pushAudit(state, `Radiology: ${status}`, 'RadiologyOrder', orderId, by.name, by.role),
      }
    }

    // Demo-only file record — see src/services/fileStorage.js for the upload
    // abstraction this is meant to be swapped for Firebase Storage behind.
    case 'ADD_FILE': {
      const { file, by } = action.payload
      const id = `FILE-${uid()}`
      const record = { ...file, id, uploadedBy: by.id, uploadedAt: nowISO() }
      return { ...state, files: [record, ...state.files] }
    }

    case 'REMOVE_FILE': {
      const { fileId, by } = action.payload
      return {
        ...state,
        files: state.files.filter(f => f.id !== fileId),
        auditLogs: pushAudit(state, 'File Removed', 'File', fileId, by.name, by.role),
      }
    }

    case 'SAVE_RADIOLOGY_REPORT': {
      const { form, by, verify, fileIds } = action.payload
      const existing = state.radiologyReports.find(r => r.radiologyOrderId === form.radiologyOrderId)
      const id = existing?.id || `RADREP-${uid()}`
      const status = verify ? 'Verified' : 'Pending'
      let radiologyReports
      if (existing) {
        radiologyReports = state.radiologyReports.map(r => r.id === id
          ? { ...r, ...form, status, fileIds: fileIds ?? r.fileIds, verifiedAt: verify ? nowISO() : r.verifiedAt }
          : r)
      } else {
        radiologyReports = [{ ...form, id, status, fileIds: fileIds || [], createdAt: nowISO(), verifiedAt: verify ? nowISO() : null }, ...state.radiologyReports]
      }
      const radiologyOrders = state.radiologyOrders.map(o => o.id === form.radiologyOrderId
        ? { ...o, status: verify ? 'Verified' : 'Report Pending' }
        : o)
      let notifications = state.notifications
      if (verify) {
        const order = state.radiologyOrders.find(o => o.id === form.radiologyOrderId)
        if (order) {
          notifications = pushNotification(state, order.doctorId, `Radiology report (${order.studyType}) is ready.`, '/doctor')
          const patient = state.patients.find(p => p.id === order.patientId)
          const patientUserId = patient && patientAccountId(state, patient.id)
          if (patientUserId) {
            notifications = pushNotification({ ...state, notifications }, patientUserId, `Your ${order.studyType} report is ready.`, '/patient')
          }
        }
      }
      return {
        ...state, radiologyReports, radiologyOrders, notifications,
        auditLogs: pushAudit(state, verify ? 'Radiology Report Verified' : 'Radiology Report Drafted', 'RadiologyReport', id, by.name, by.role),
      }
    }

    // ===== IPD / Ward (§1B) =====
    case 'ADMIT_PATIENT': {
      const { form, by } = action.payload
      const id = `ADM-${uid()}`
      const admission = { ...form, id, status: 'Admitted', admittedBy: by.id, admissionDate: nowISO(), dischargeDate: null, createdAt: nowISO() }
      return {
        ...state,
        ipdAdmissions: [admission, ...state.ipdAdmissions],
        notifications: pushNotification(state, form.attendingDoctorId, 'A new patient has been admitted (IPD) under your care.', '/doctor'),
        auditLogs: pushAudit(state, 'Patient Admitted (IPD)', 'Admission', id, by.name, by.role, { bed: form.bedId }),
      }
    }

    case 'DISCHARGE_ADMISSION': {
      const { admissionId, by } = action.payload
      return {
        ...state,
        ipdAdmissions: state.ipdAdmissions.map(a => a.id === admissionId ? { ...a, status: 'Discharged', dischargeDate: nowISO() } : a),
        auditLogs: pushAudit(state, 'Patient Discharged', 'Admission', admissionId, by.name, by.role),
      }
    }

    case 'TRANSFER_ADMISSION': {
      const { admissionId, bedId, by } = action.payload
      return {
        ...state,
        ipdAdmissions: state.ipdAdmissions.map(a => a.id === admissionId ? { ...a, bedId } : a),
        auditLogs: pushAudit(state, 'Patient Transferred', 'Admission', admissionId, by.name, by.role, { newBed: bedId }),
      }
    }

    case 'RECORD_VITALS': {
      const { form, by } = action.payload
      const id = `VIT-${uid()}`
      const vital = { ...form, id, recordedBy: by.id, recordedAt: nowISO() }
      return { ...state, vitals: [vital, ...state.vitals] }
    }

    case 'ADD_NURSING_NOTE': {
      const { form, by } = action.payload
      const id = `NNOTE-${uid()}`
      const note = { ...form, id, recordedBy: by.id, recordedAt: nowISO() }
      return {
        ...state,
        nursingNotes: [note, ...state.nursingNotes],
        auditLogs: pushAudit(state, 'Nursing Note Added', 'Admission', form.admissionId, by.name, by.role),
      }
    }

    // ===== Hospital Inventory (§4) — separate from pharmacy medicine stock =====
    case 'ADD_HOSPITAL_ITEM': {
      const { form, by } = action.payload
      const existing = state.hospitalInventory.find(i => i.name.trim().toLowerCase() === form.name.trim().toLowerCase())
      const qty = Number(form.quantity) || 0
      let hospitalInventory
      let itemId
      if (existing) {
        itemId = existing.id
        hospitalInventory = state.hospitalInventory.map(i => i.id === existing.id
          ? { ...i, ...form, quantity: i.quantity + qty, available: i.available + qty, lastUpdated: nowISO() }
          : i)
      } else {
        itemId = `AST-${uid()}`
        const item = { id: itemId, ...form, quantity: qty, available: qty, inUse: 0, damaged: 0, underMaintenance: 0, lastUpdated: nowISO() }
        hospitalInventory = [item, ...state.hospitalInventory]
      }
      const hospitalInventoryTransactions = [
        { id: `HTXN-${uid()}`, itemId, item: form.name, type: 'Stock Added', quantity: qty, location: form.location, department: form.department, performedBy: by.id, notes: form.notes || '', at: nowISO() },
        ...state.hospitalInventoryTransactions,
      ]
      return {
        ...state, hospitalInventory, hospitalInventoryTransactions,
        auditLogs: pushAudit(state, 'Hospital Inventory Item Added', 'HospitalInventory', itemId, by.name, by.role, { item: form.name, quantity: qty }),
      }
    }

    case 'HOSPITAL_INVENTORY_MOVEMENT': {
      const { itemId, type, quantity, location, department, notes, by } = action.payload
      const item = state.hospitalInventory.find(i => i.id === itemId)
      const qty = Number(quantity) || 0
      let updates = {}
      if (type === 'Assigned to Department') updates = { available: Math.max(0, item.available - qty), inUse: item.inUse + qty, department: department || item.department }
      else if (type === 'Returned') updates = { available: item.available + qty, inUse: Math.max(0, item.inUse - qty) }
      else if (type === 'Marked Damaged') updates = { available: Math.max(0, item.available - qty), damaged: item.damaged + qty }
      else if (type === 'Marked Under Maintenance') updates = { available: Math.max(0, item.available - qty), underMaintenance: item.underMaintenance + qty }
      else if (type === 'Moved') updates = { location: location || item.location }
      else if (type === 'Retired') updates = { quantity: Math.max(0, item.quantity - qty), available: Math.max(0, item.available - qty) }
      const hospitalInventory = state.hospitalInventory.map(i => i.id === itemId ? { ...i, ...updates, lastUpdated: nowISO() } : i)
      const hospitalInventoryTransactions = [
        { id: `HTXN-${uid()}`, itemId, item: item.name, type, quantity: qty, location: location || item.location, department: department || item.department, performedBy: by.id, notes: notes || '', at: nowISO() },
        ...state.hospitalInventoryTransactions,
      ]
      return {
        ...state, hospitalInventory, hospitalInventoryTransactions,
        auditLogs: pushAudit(state, `Hospital Inventory: ${type}`, 'HospitalInventory', itemId, by.name, by.role, { quantity: qty }),
      }
    }

    // ===== Billing (§2) =====
    case 'CREATE_BILL': {
      const { form, by } = action.payload
      const id = `BILL-${uid()}`
      const bill = { ...form, id, amountPaid: 0, balance: form.total, status: 'Unpaid', createdBy: by.id, createdAt: nowISO() }
      let notifications = state.notifications
      const patientUserId = patientAccountId(state, form.patientId)
      if (patientUserId) {
        notifications = pushNotification(state, patientUserId, `A new invoice of $${form.total.toFixed(2)} has been created for your visit.`, '/patient')
      }
      return {
        ...state,
        bills: [bill, ...state.bills],
        notifications,
        auditLogs: pushAudit(state, 'Invoice Created', 'Bill', id, by.name, by.role, { total: form.total }),
      }
    }

    case 'RECORD_PAYMENT': {
      const { billId, amount, method, by } = action.payload
      const bill = state.bills.find(b => b.id === billId)
      const amt = Number(amount) || 0
      const newPaid = bill.amountPaid + amt
      const newBalance = Math.max(0, Math.round((bill.total - newPaid) * 100) / 100)
      const status = newBalance <= 0 ? 'Paid' : (newPaid > 0 ? 'Partially Paid' : 'Unpaid')
      const bills = state.bills.map(b => b.id === billId ? { ...b, amountPaid: newPaid, balance: newBalance, status } : b)
      const payment = { id: `PAY-${uid()}`, billId, patientId: bill.patientId, amount: amt, method, recordedBy: by.id, recordedAt: nowISO() }
      return {
        ...state,
        bills, payments: [payment, ...state.payments],
        auditLogs: pushAudit(state, 'Payment Recorded', 'Payment', payment.id, by.name, by.role, { amount: amt, method }),
      }
    }

    case 'DEMO_FORWARD_NOTIFY_RADIOLOGY': {
      const { orderIds, by } = action.payload
      const radiologyOrders = state.radiologyOrders.map(o => orderIds.includes(o.id) ? { ...o, notifiedRadiology: true } : o)
      let notifications = state.notifications
      orderIds.forEach(() => {
        notifications = pushNotification({ ...state, notifications }, 'U-RAD-1', 'New imaging request received from Doctor.', '/radiology')
      })
      return {
        ...state, radiologyOrders, notifications,
        auditLogs: pushAudit(state, 'Demo Forward: Radiology Notified', 'RadiologyOrder', orderIds.join(','), by.name, by.role),
      }
    }

    case 'RESET_DEMO':
      return action.payload

    default:
      return state
  }
}
