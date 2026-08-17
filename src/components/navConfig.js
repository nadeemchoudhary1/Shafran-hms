// Per-role sidebar navigation. See blueprint §6 — every role gets its own nav.
export const NAV = {
  admin: [
    { to: '/admin', label: 'Overview', icon: '◆', end: true },
    { to: '/admin/patients', label: 'Patients', icon: '▤' },
    { to: '/admin/appointments', label: 'Appointments', icon: '◷' },
    { to: '/admin/workflow', label: 'Patient Journeys', icon: '⇥' },
    { to: '/admin/tasks', label: 'Staff Tasks', icon: '☑' },
    { to: '/admin/audit', label: 'Audit Trail', icon: '≡' },
  ],
  receptionist: [
    { to: '/reception', label: 'Overview', icon: '◆', end: true },
    { to: '/reception/patients', label: 'Patients', icon: '▤' },
    { to: '/reception/appointments', label: 'Appointments', icon: '◷' },
    { to: '/reception/tasks', label: 'My Tasks', icon: '☑' },
  ],
  doctor: [
    { to: '/doctor', label: 'Overview', icon: '◆', end: true },
    { to: '/doctor/appointments', label: 'My Schedule', icon: '◷' },
    { to: '/doctor/patients', label: 'Patients', icon: '▤' },
    { to: '/doctor/tasks', label: 'My Tasks', icon: '☑' },
  ],
  lab: [
    { to: '/lab', label: 'Overview', icon: '◆', end: true },
    { to: '/lab/orders', label: 'Lab Orders', icon: '⚗' },
    { to: '/lab/tasks', label: 'My Tasks', icon: '☑' },
  ],
  pharmacist: [
    { to: '/pharmacy', label: 'Overview', icon: '◆', end: true },
    { to: '/pharmacy/prescriptions', label: 'Prescriptions', icon: '⚕' },
    { to: '/pharmacy/patients', label: 'Patients', icon: '▤' },
    { to: '/pharmacy/inventory', label: 'Inventory', icon: '⛁' },
    { to: '/pharmacy/tasks', label: 'My Tasks', icon: '☑' },
  ],
  patient: [
    { to: '/patient', label: 'Overview', icon: '◆', end: true },
    { to: '/patient/appointments', label: 'My Appointments', icon: '◷' },
    { to: '/patient/book', label: 'Book Appointment', icon: '+' },
    { to: '/patient/history', label: 'Visit History', icon: '⇥' },
    { to: '/patient/prescriptions', label: 'Prescriptions & Medicines', icon: '⚕' },
    { to: '/patient/reports', label: 'Lab Reports', icon: '⚗' },
    { to: '/patient/profile', label: 'My Profile', icon: '☺' },
  ],
  worker: [
    { to: '/worker', label: 'My Tasks', icon: '☑', end: true },
  ],
}
