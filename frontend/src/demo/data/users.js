// Demo authentication accounts. NOT production auth — see blueprint §5.
export const users = [
  {
    id: 'U-ADMIN-1', role: 'admin', name: 'Farrukh Sattarov',
    email: 'admin@shafran-demo.com', password: 'demo123',
    title: 'Hospital Administrator', initials: 'FS',
  },
  {
    id: 'U-RECEP-1', role: 'receptionist', name: 'Nilufar Qodirova',
    email: 'reception@shafran-demo.com', password: 'demo123',
    title: 'Front Desk, Ground Floor', initials: 'NQ',
  },
  {
    id: 'U-DOC-1', role: 'doctor', name: 'Dr. Ahmed Rahman',
    email: 'doctor@shafran-demo.com', password: 'demo123',
    title: 'Consultant Oncologist', department: 'Oncology', initials: 'AR',
  },
  {
    id: 'U-LAB-1', role: 'lab', name: 'Karim Boronov',
    email: 'lab@shafran-demo.com', password: 'demo123',
    title: 'Laboratory Technician', initials: 'KB',
  },
  {
    id: 'U-PHARM-1', role: 'pharmacist', name: 'Dilnoza Yusupova',
    email: 'pharmacy@shafran-demo.com', password: 'demo123',
    title: 'Chief Pharmacist', initials: 'DY',
  },
  {
    id: 'U-WORK-1', role: 'worker', name: 'Bakhtiyor Nazarov',
    email: 'worker@shafran-demo.com', password: 'demo123',
    title: 'Hospital Support Staff', initials: 'BN',
  },
  {
    id: 'U-PAT-1', role: 'patient', name: 'Arman Karim',
    email: 'patient@shafran-demo.com', password: 'demo123',
    title: 'Patient', initials: 'AK', patientId: 'SH-000001',
  },
  {
    id: 'U-NURSE-1', role: 'nursing', name: 'Sitora Rakhimova',
    email: 'nursing@shafran-demo.com', password: 'demo123',
    title: 'Ward Sister, Oncology Ward', initials: 'SR',
  },
  {
    id: 'U-BILL-1', role: 'billing', name: 'Umed Sharipov',
    email: 'billing@shafran-demo.com', password: 'demo123', pin: '1234',
    title: 'Billing Officer', initials: 'US',
  },
  {
    id: 'U-RAD-1', role: 'radiology', name: 'Zarina Nazarova',
    email: 'radiology@shafran-demo.com', password: 'demo123',
    title: 'Radiology Technologist', initials: 'ZN',
  },
]

// A couple of extra doctors so lists/filters feel real; not login-enabled in this demo.
export const otherDoctors = [
  { id: 'U-DOC-2', role: 'doctor', name: 'Dr. Malika Yusupova', department: 'Cardiology', initials: 'MY' },
  { id: 'U-DOC-3', role: 'doctor', name: 'Dr. Bekzod Aliyev', department: 'General Medicine', initials: 'BA' },
  { id: 'U-DOC-4', role: 'doctor', name: 'Dr. Ali Hassan', department: 'Pediatrics', initials: 'AH' },
]

export const allDoctors = [users.find(u => u.role === 'doctor'), ...otherDoctors]
