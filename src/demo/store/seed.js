import { initialPatients } from '../data/patients.js'
import { users, allDoctors } from '../data/users.js'
import { initialInventory } from '../data/inventory.js'

function addDays(days, hh = 9, mm = 0) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  d.setHours(hh, mm, 0, 0)
  return d.toISOString()
}

// Builds a fresh initial demo state, anchored to "today" so the countdown /
// waiting-time / dashboard-date features always feel live. See blueprint §10, §32.
export function buildSeedState() {
  const patients = initialPatients

  const appointments = [
    // --- Historical, already-completed visit for the primary patient ---
    {
      id: 'APT-000001', patientId: 'SH-000001', doctorId: 'U-DOC-1', department: 'Oncology',
      date: addDays(-6, 10, 0).slice(0, 10), time: '10:00', status: 'Completed',
      reason: 'Follow-up consultation', createdBy: 'U-RECEP-1', createdAt: addDays(-7, 9, 0),
    },
    // --- Today's live appointment for the primary patient (drives the countdown demo) ---
    {
      id: 'APT-000002', patientId: 'SH-000001', doctorId: 'U-DOC-1', department: 'Oncology',
      date: addDays(0, 10, 30).slice(0, 10), time: '10:30', status: 'Confirmed',
      reason: 'Chemotherapy review', createdBy: 'U-RECEP-1', createdAt: addDays(-2, 9, 0),
      scheduledAt: addDays(0, 10, 30),
    },
    // --- A few more, to populate reception/doctor/admin lists realistically ---
    {
      id: 'APT-000003', patientId: 'SH-000002', doctorId: 'U-DOC-2', department: 'Cardiology',
      date: addDays(0, 9, 0).slice(0, 10), time: '09:00', status: 'Waiting',
      reason: 'Chest pain review', createdBy: 'U-RECEP-1', createdAt: addDays(-1, 9, 0),
      scheduledAt: addDays(0, 9, 0),
    },
    {
      id: 'APT-000004', patientId: 'SH-000003', doctorId: 'U-DOC-3', department: 'General Medicine',
      date: addDays(0, 11, 15).slice(0, 10), time: '11:15', status: 'Requested',
      reason: 'General check-up', createdBy: 'U-RECEP-1', createdAt: addDays(0, 8, 0),
      scheduledAt: addDays(0, 11, 15),
    },
    {
      id: 'APT-000005', patientId: 'SH-000004', doctorId: 'U-DOC-4', department: 'Pediatrics',
      date: addDays(1, 9, 30).slice(0, 10), time: '09:30', status: 'Confirmed',
      reason: 'Vaccination review', createdBy: 'U-RECEP-1', createdAt: addDays(-1, 12, 0),
      scheduledAt: addDays(1, 9, 30),
    },
    {
      id: 'APT-000006', patientId: 'SH-000005', doctorId: 'U-DOC-1', department: 'Oncology',
      date: addDays(-1, 15, 0).slice(0, 10), time: '15:00', status: 'No-show',
      reason: 'Routine screening', createdBy: 'U-RECEP-1', createdAt: addDays(-3, 9, 0),
    },
    {
      id: 'APT-000007', patientId: 'SH-000006', doctorId: 'U-DOC-2', department: 'Cardiology',
      date: addDays(0, 14, 0).slice(0, 10), time: '14:00', status: 'Confirmed',
      reason: 'ECG review', createdBy: 'U-RECEP-1', createdAt: addDays(0, 8, 30),
      scheduledAt: addDays(0, 14, 0),
    },
  ]

  const consultations = [
    {
      id: 'CON-000001', patientId: 'SH-000001', appointmentId: 'APT-000001', doctorId: 'U-DOC-1',
      chiefComplaint: 'Fatigue and reduced appetite since last cycle.',
      history: 'Stage II breast cancer, on adjuvant chemotherapy, cycle 4 of 6.',
      examination: 'Alert, oriented. Mild pallor. No lymphadenopathy. Chest clear.',
      diagnosis: 'Chemotherapy-related fatigue, mild anaemia suspected.',
      investigationAdvised: 'CBC',
      treatmentPlan: 'Continue current chemotherapy protocol. Monitor CBC before next cycle.',
      advice: 'Increase fluid intake, iron-rich diet, rest between cycles.',
      followUpDate: addDays(0, 10, 30).slice(0, 10),
      referral: '', notes: 'Patient tolerating treatment reasonably well.',
      status: 'Completed', createdAt: addDays(-6, 10, 20), updatedAt: addDays(-6, 10, 45),
    },
  ]

  const labOrders = [
    {
      id: 'LAB-000001', patientId: 'SH-000001', doctorId: 'U-DOC-1', consultationId: 'CON-000001',
      test: 'CBC', priority: 'Routine', notes: 'Repeat CBC after consultation.',
      status: 'Verified', createdAt: addDays(-6, 10, 46), notifiedLab: true,
    },
  ]

  const labReports = [
    {
      id: 'REP-000001', labOrderId: 'LAB-000001', patientId: 'SH-000001', test: 'CBC',
      sampleDate: addDays(-6, 11, 15).slice(0, 10),
      result: 'Hb 10.8 g/dL, WBC 5.2 x10^9/L, Platelets 210 x10^9/L',
      referenceRange: 'Hb 12–16 g/dL, WBC 4–11 x10^9/L, Platelets 150–400 x10^9/L',
      remarks: 'Mild anaemia, consistent with chemotherapy. No neutropenia.',
      technician: 'Karim Boronov', verifier: 'Karim Boronov',
      status: 'Verified', createdAt: addDays(-6, 13, 0), verifiedAt: addDays(-6, 14, 0),
    },
  ]

  const prescriptions = [
    {
      id: 'RX-000001', patientId: 'SH-000001', doctorId: 'U-DOC-1', consultationId: 'CON-000001',
      medicines: [
        { id: 'PXM-1', medicineId: 'MED-006', name: 'Ondansetron', dose: '8 mg', frequency: '2 times daily', duration: '5 days', quantity: 10, instructions: 'Before meals, for nausea' },
        { id: 'PXM-2', medicineId: 'MED-001', name: 'Paracetamol', dose: '500 mg', frequency: '3 times daily', duration: '5 days', quantity: 15, instructions: 'After food, for fever/pain' },
      ],
      status: 'Issued', createdAt: addDays(-6, 10, 50), notifiedPharmacy: true,
    },
  ]

  const medicineIssues = [
    {
      id: 'ISS-000001', prescriptionId: 'RX-000001', patientId: 'SH-000001',
      items: [
        { medicineId: 'MED-006', name: 'Ondansetron', batch: 'OND-2408', quantity: 10 },
        { medicineId: 'MED-001', name: 'Paracetamol', batch: 'PCM-2410', quantity: 15 },
      ],
      issuedBy: 'U-PHARM-1', issuedAt: addDays(-6, 16, 0),
    },
  ]

  const tasks = [
    {
      id: 'TSK-000001', title: 'Prepare conference room for board meeting',
      description: 'Set up chairs, projector and refreshments in Conference Room B.',
      assignedTo: 'U-WORK-1', department: 'Administration', priority: 'Medium',
      dueDate: addDays(0, 17, 0).slice(0, 10), status: 'Pending',
      createdBy: 'U-ADMIN-1', createdAt: addDays(-1, 9, 0), comments: [],
    },
    {
      id: 'TSK-000002', title: 'Deliver patient file to Oncology',
      description: 'Bring the physical patient file for SH-000005 to Dr. Ahmed Rahman.',
      assignedTo: 'U-WORK-1', department: 'Oncology', patientId: 'SH-000005',
      priority: 'High', dueDate: addDays(0, 12, 0).slice(0, 10), status: 'In Progress',
      createdBy: 'U-ADMIN-1', createdAt: addDays(0, 8, 15),
      comments: [{ by: 'U-WORK-1', at: addDays(0, 8, 40), text: 'On my way to records room.' }],
    },
    {
      id: 'TSK-000003', title: 'Restock linen in Ward 3',
      description: 'Ward 3 supply cupboard is low on bedsheets and pillow covers.',
      assignedTo: 'U-WORK-1', department: 'Housekeeping', priority: 'Low',
      dueDate: addDays(-1, 17, 0).slice(0, 10), status: 'Completed',
      createdBy: 'U-ADMIN-1', createdAt: addDays(-2, 9, 0), comments: [],
    },
  ]

  const notifications = [
    { id: 'NTF-000001', userId: 'U-PAT-1', message: 'Your appointment with Dr. Ahmed Rahman is confirmed for today at 10:30.', createdAt: addDays(-2, 9, 5), read: true, link: '/patient' },
    { id: 'NTF-000002', userId: 'U-DOC-1', message: 'New patient appointment received for today, 10:30.', createdAt: addDays(-2, 9, 6), read: true, link: '/doctor' },
    { id: 'NTF-000003', userId: 'U-ADMIN-1', message: 'New patient registered: Gulnora Sharipova (SH-000006).', createdAt: addDays(0, 8, 30), read: false, link: '/admin/patients' },
  ]

  const auditLogs = [
    { id: 'AUD-000001', action: 'Patient Created', entity: 'Patient', entityId: 'SH-000001', by: 'Nilufar Qodirova', byRole: 'receptionist', at: '2026-08-10T08:40:00Z' },
    { id: 'AUD-000002', action: 'Appointment Created', entity: 'Appointment', entityId: 'APT-000001', by: 'Nilufar Qodirova', byRole: 'receptionist', at: addDays(-7, 9, 0) },
    { id: 'AUD-000003', action: 'Consultation Added', entity: 'Consultation', entityId: 'CON-000001', by: 'Dr. Ahmed Rahman', byRole: 'doctor', at: addDays(-6, 10, 45) },
    { id: 'AUD-000004', action: 'Lab Order Created', entity: 'LabOrder', entityId: 'LAB-000001', by: 'Dr. Ahmed Rahman', byRole: 'doctor', at: addDays(-6, 10, 46) },
    { id: 'AUD-000005', action: 'Lab Report Verified', entity: 'LabReport', entityId: 'REP-000001', by: 'Karim Boronov', byRole: 'lab', at: addDays(-6, 14, 0) },
    { id: 'AUD-000006', action: 'Prescription Created', entity: 'Prescription', entityId: 'RX-000001', by: 'Dr. Ahmed Rahman', byRole: 'doctor', at: addDays(-6, 10, 50) },
    { id: 'AUD-000007', action: 'Medicine Issued', entity: 'Prescription', entityId: 'RX-000001', by: 'Dilnoza Yusupova', byRole: 'pharmacist', at: addDays(-6, 16, 0) },
    { id: 'AUD-000008', action: 'Patient Created', entity: 'Patient', entityId: 'SH-000006', by: 'Nilufar Qodirova', byRole: 'receptionist', at: addDays(0, 8, 30) },
  ]

  return {
    patients, doctors: allDoctors, appointments, consultations,
    labOrders, labReports, prescriptions, medicineIssues,
    inventory: initialInventory, tasks, notifications, auditLogs,
    counter: 6, // last used patient/mrn sequence number
  }
}
