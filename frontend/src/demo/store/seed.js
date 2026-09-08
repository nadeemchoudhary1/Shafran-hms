import { initialPatients } from '../data/patients.js'
import { users, allDoctors } from '../data/users.js'
import { initialInventory } from '../data/inventory.js'
import { BEDS } from '../data/wards.js'

function addDays(days, hh = 9, mm = 0) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  d.setHours(hh, mm, 0, 0)
  return d.toISOString()
}

// Builds a fresh initial demo state, anchored to "today" so the countdown /
// waiting-time / dashboard-date features always feel live. See blueprint §10, §32.
//
// Arman Karim (SH-000001) is the primary demo patient: 6 visits spanning an
// oncology treatment course (Initial Consultation → Follow-up → Lab Review →
// Treatment Review → Follow-up → today's Current Visit), each one a full
// appointment → consultation → lab → prescription → medicine-issue chain.
// See blueprint §33/§34.
export function buildSeedState() {
  const patients = initialPatients

  const appointments = [
    // ===== Arman Karim (SH-000001) — 6-visit oncology treatment course =====
    {
      id: 'APT-000001', patientId: 'SH-000001', doctorId: 'U-DOC-1', department: 'Oncology',
      date: addDays(-42, 10, 0).slice(0, 10), time: '10:00', status: 'Completed', visitType: 'Initial Consultation',
      reason: 'New diagnosis — initial oncology consultation', createdBy: 'U-RECEP-1', createdAt: addDays(-43, 9, 0),
    },
    {
      id: 'APT-000002', patientId: 'SH-000001', doctorId: 'U-DOC-1', department: 'Oncology',
      date: addDays(-35, 10, 0).slice(0, 10), time: '10:00', status: 'Completed', visitType: 'Follow-up',
      reason: 'Chemotherapy cycle 2 follow-up', createdBy: 'U-RECEP-1', createdAt: addDays(-42, 11, 0),
    },
    {
      id: 'APT-000003', patientId: 'SH-000001', doctorId: 'U-DOC-1', department: 'Oncology',
      date: addDays(-28, 10, 0).slice(0, 10), time: '10:00', status: 'Completed', visitType: 'Lab Review',
      reason: 'Tumour marker lab review', createdBy: 'U-RECEP-1', createdAt: addDays(-35, 11, 0),
    },
    {
      id: 'APT-000004', patientId: 'SH-000001', doctorId: 'U-DOC-1', department: 'Oncology',
      date: addDays(-21, 10, 0).slice(0, 10), time: '10:00', status: 'Completed', visitType: 'Treatment Review',
      reason: 'Treatment review — start hormone therapy', createdBy: 'U-RECEP-1', createdAt: addDays(-28, 11, 0),
    },
    {
      id: 'APT-000005', patientId: 'SH-000001', doctorId: 'U-DOC-1', department: 'Oncology',
      date: addDays(-6, 10, 0).slice(0, 10), time: '10:00', status: 'Completed', visitType: 'Follow-up',
      reason: 'Follow-up consultation', createdBy: 'U-RECEP-1', createdAt: addDays(-7, 9, 0),
    },
    // --- Today's live appointment (drives the countdown demo) ---
    {
      id: 'APT-000006', patientId: 'SH-000001', doctorId: 'U-DOC-1', department: 'Oncology',
      date: addDays(0, 10, 30).slice(0, 10), time: '10:30', status: 'Confirmed', visitType: 'Current Visit',
      reason: 'Chemotherapy review', createdBy: 'U-RECEP-1', createdAt: addDays(-2, 9, 0),
      scheduledAt: addDays(0, 10, 30),
    },
    // ===== A few more, to populate reception/doctor/admin lists realistically =====
    {
      id: 'APT-000007', patientId: 'SH-000002', doctorId: 'U-DOC-2', department: 'Cardiology',
      date: addDays(0, 9, 0).slice(0, 10), time: '09:00', status: 'Waiting',
      reason: 'Chest pain review', createdBy: 'U-RECEP-1', createdAt: addDays(-1, 9, 0),
      scheduledAt: addDays(0, 9, 0),
    },
    {
      id: 'APT-000008', patientId: 'SH-000003', doctorId: 'U-DOC-3', department: 'General Medicine',
      date: addDays(0, 11, 15).slice(0, 10), time: '11:15', status: 'Requested',
      reason: 'General check-up', createdBy: 'U-RECEP-1', createdAt: addDays(0, 8, 0),
      scheduledAt: addDays(0, 11, 15),
    },
    {
      id: 'APT-000009', patientId: 'SH-000004', doctorId: 'U-DOC-4', department: 'Pediatrics',
      date: addDays(1, 9, 30).slice(0, 10), time: '09:30', status: 'Confirmed',
      reason: 'Vaccination review', createdBy: 'U-RECEP-1', createdAt: addDays(-1, 12, 0),
      scheduledAt: addDays(1, 9, 30),
    },
    {
      id: 'APT-000010', patientId: 'SH-000005', doctorId: 'U-DOC-1', department: 'Oncology',
      date: addDays(-1, 15, 0).slice(0, 10), time: '15:00', status: 'No-show',
      reason: 'Routine screening', createdBy: 'U-RECEP-1', createdAt: addDays(-3, 9, 0),
    },
    {
      id: 'APT-000011', patientId: 'SH-000006', doctorId: 'U-DOC-2', department: 'Cardiology',
      date: addDays(0, 14, 0).slice(0, 10), time: '14:00', status: 'Confirmed',
      reason: 'ECG review', createdBy: 'U-RECEP-1', createdAt: addDays(0, 8, 30),
      scheduledAt: addDays(0, 14, 0),
    },
    {
      id: 'APT-000012', patientId: 'SH-000007', doctorId: 'U-DOC-3', department: 'General Medicine',
      date: addDays(2, 10, 0).slice(0, 10), time: '10:00', status: 'Requested',
      reason: 'Persistent cough', createdBy: 'U-RECEP-1', createdAt: addDays(0, 9, 30),
      scheduledAt: addDays(2, 10, 0),
    },
    {
      id: 'APT-000013', patientId: 'SH-000008', doctorId: 'U-DOC-4', department: 'Pediatrics',
      date: addDays(0, 16, 0).slice(0, 10), time: '16:00', status: 'Completed',
      reason: 'Growth check-up', createdBy: 'U-RECEP-1', createdAt: addDays(-4, 9, 0),
    },
  ]

  const consultations = [
    {
      id: 'CON-000001', patientId: 'SH-000001', appointmentId: 'APT-000001', doctorId: 'U-DOC-1',
      chiefComplaint: 'New breast lump found on self-examination, referred by GP.',
      history: 'No prior malignancy. Family history of breast cancer (mother).',
      examination: '2.5cm firm mass, upper outer left breast. No axillary lymphadenopathy.',
      diagnosis: 'Stage II breast cancer (T2N1M0), ER+/HER2-.',
      investigationAdvised: 'CBC',
      treatmentPlan: 'Start neoadjuvant chemotherapy protocol AC-T, cycle 1 today.',
      advice: 'Discussed chemotherapy side effects and supportive care plan.',
      followUpDate: addDays(-35, 10, 0).slice(0, 10),
      referral: '', notes: 'Patient counselled and consented to treatment plan.',
      status: 'Completed', treatmentResponse: 'Initial',
      createdAt: addDays(-42, 10, 20), updatedAt: addDays(-42, 10, 45),
    },
    {
      id: 'CON-000002', patientId: 'SH-000001', appointmentId: 'APT-000002', doctorId: 'U-DOC-1',
      chiefComplaint: 'Mild nausea after cycle 1, otherwise tolerating well.',
      history: 'Completed chemotherapy cycle 1 without major complications.',
      examination: 'Alert, well-nourished. No pallor. Chest clear.',
      diagnosis: 'On track with AC-T protocol; proceeding to cycle 2.',
      investigationAdvised: '',
      treatmentPlan: 'Proceed with chemotherapy cycle 2. Continue antiemetic support.',
      advice: 'Small frequent meals, continue iron-rich diet.',
      followUpDate: addDays(-28, 10, 0).slice(0, 10),
      referral: '', notes: 'Good tolerance of treatment so far.',
      status: 'Completed', treatmentResponse: 'Improving',
      createdAt: addDays(-35, 10, 15), updatedAt: addDays(-35, 10, 40),
    },
    {
      id: 'CON-000003', patientId: 'SH-000001', appointmentId: 'APT-000003', doctorId: 'U-DOC-1',
      chiefComplaint: 'Routine review of tumour marker trend before cycle 3.',
      history: 'Two chemotherapy cycles completed. Reports reduced lump size.',
      examination: 'Mass now approx. 1.8cm, softer on palpation.',
      diagnosis: 'Partial response to neoadjuvant chemotherapy — tumour marker trending down.',
      investigationAdvised: 'Tumour Marker Panel (CA 15-3)',
      treatmentPlan: 'Continue chemotherapy cycle 3 as planned.',
      advice: 'Continue current supportive care regimen.',
      followUpDate: addDays(-21, 10, 0).slice(0, 10),
      referral: '', notes: 'Encouraging early response.',
      status: 'Completed', treatmentResponse: 'Improving',
      createdAt: addDays(-28, 10, 10), updatedAt: addDays(-28, 11, 30),
    },
    {
      id: 'CON-000004', patientId: 'SH-000001', appointmentId: 'APT-000004', doctorId: 'U-DOC-1',
      chiefComplaint: 'Review ahead of starting adjuvant hormone therapy.',
      history: 'Completed chemotherapy course. ER+ receptor status confirmed on biopsy.',
      examination: 'Residual mass 1.0cm. No new findings.',
      diagnosis: 'Good response to chemotherapy; proceeding to hormone therapy phase.',
      investigationAdvised: '',
      treatmentPlan: 'Start Tamoxifen 20mg daily for adjuvant hormone therapy.',
      advice: 'Discussed long-term hormone therapy side effects and adherence.',
      followUpDate: addDays(-6, 10, 0).slice(0, 10),
      referral: '', notes: 'Patient agreeable to hormone therapy plan.',
      status: 'Completed', treatmentResponse: 'Stable',
      createdAt: addDays(-21, 10, 5), updatedAt: addDays(-21, 10, 35),
    },
    {
      id: 'CON-000005', patientId: 'SH-000001', appointmentId: 'APT-000005', doctorId: 'U-DOC-1',
      chiefComplaint: 'Fatigue and reduced appetite since starting Tamoxifen.',
      history: 'On Tamoxifen 20mg daily for 2 weeks. Otherwise stable.',
      examination: 'Alert, oriented. Mild pallor. No lymphadenopathy. Chest clear.',
      diagnosis: 'Tamoxifen-related fatigue, mild anaemia suspected.',
      investigationAdvised: 'CBC',
      treatmentPlan: 'Continue Tamoxifen. Monitor CBC. Repeat antiemetic support as needed.',
      advice: 'Increase fluid intake, iron-rich diet, rest as needed.',
      followUpDate: addDays(0, 10, 30).slice(0, 10),
      referral: '', notes: 'Patient tolerating treatment reasonably well overall.',
      status: 'Completed', treatmentResponse: 'Needs Review',
      createdAt: addDays(-6, 10, 20), updatedAt: addDays(-6, 10, 45),
    },
  ]

  const labOrders = [
    {
      id: 'LAB-000001', patientId: 'SH-000001', doctorId: 'U-DOC-1', consultationId: 'CON-000001',
      test: 'CBC', priority: 'Routine', notes: 'Baseline CBC before starting chemotherapy.',
      status: 'Verified', createdAt: addDays(-42, 10, 46), notifiedLab: true,
    },
    {
      id: 'LAB-000002', patientId: 'SH-000001', doctorId: 'U-DOC-1', consultationId: 'CON-000003',
      test: 'Tumour Marker Panel (CA 15-3)', priority: 'Routine', notes: 'Track response to neoadjuvant chemotherapy.',
      status: 'Verified', createdAt: addDays(-28, 11, 31), notifiedLab: true,
    },
    {
      id: 'LAB-000003', patientId: 'SH-000001', doctorId: 'U-DOC-1', consultationId: 'CON-000005',
      test: 'CBC', priority: 'Routine', notes: 'Repeat CBC after consultation.',
      status: 'Verified', createdAt: addDays(-6, 10, 46), notifiedLab: true,
    },
  ]

  const labReports = [
    {
      id: 'REP-000001', labOrderId: 'LAB-000001', patientId: 'SH-000001', test: 'CBC',
      sampleDate: addDays(-42, 11, 15).slice(0, 10),
      result: 'Hb 13.2 g/dL, WBC 6.8 x10^9/L, Platelets 260 x10^9/L',
      referenceRange: 'Hb 12–16 g/dL, WBC 4–11 x10^9/L, Platelets 150–400 x10^9/L',
      remarks: 'Baseline values within normal limits.',
      technician: 'Karim Boronov', verifier: 'Karim Boronov',
      status: 'Verified', createdAt: addDays(-42, 13, 0), verifiedAt: addDays(-42, 14, 0),
    },
    {
      id: 'REP-000002', labOrderId: 'LAB-000002', patientId: 'SH-000001', test: 'Tumour Marker Panel (CA 15-3)',
      sampleDate: addDays(-28, 12, 0).slice(0, 10),
      result: 'CA 15-3: 22 U/mL (down from 34 U/mL at diagnosis)',
      referenceRange: 'Normal: < 30 U/mL',
      remarks: 'Downward trend consistent with treatment response.',
      technician: 'Karim Boronov', verifier: 'Karim Boronov',
      status: 'Verified', createdAt: addDays(-28, 14, 0), verifiedAt: addDays(-28, 15, 0),
    },
    {
      id: 'REP-000003', labOrderId: 'LAB-000003', patientId: 'SH-000001', test: 'CBC',
      sampleDate: addDays(-6, 11, 15).slice(0, 10),
      result: 'Hb 10.8 g/dL, WBC 5.2 x10^9/L, Platelets 210 x10^9/L',
      referenceRange: 'Hb 12–16 g/dL, WBC 4–11 x10^9/L, Platelets 150–400 x10^9/L',
      remarks: 'Mild anaemia, consistent with ongoing treatment. No neutropenia.',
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
      status: 'Issued', createdAt: addDays(-42, 10, 50), notifiedPharmacy: true,
    },
    {
      id: 'RX-000002', patientId: 'SH-000001', doctorId: 'U-DOC-1', consultationId: 'CON-000004',
      medicines: [
        { id: 'PXM-3', medicineId: 'MED-007', name: 'Tamoxifen', dose: '20 mg', frequency: 'Once daily', duration: '30 days', quantity: 20, instructions: 'Same time every day, long-term hormone therapy' },
      ],
      status: 'Issued', createdAt: addDays(-21, 10, 40), notifiedPharmacy: true,
    },
    {
      id: 'RX-000003', patientId: 'SH-000001', doctorId: 'U-DOC-1', consultationId: 'CON-000005',
      medicines: [
        { id: 'PXM-4', medicineId: 'MED-006', name: 'Ondansetron', dose: '8 mg', frequency: '2 times daily', duration: '5 days', quantity: 10, instructions: 'Before meals, for nausea' },
        { id: 'PXM-5', medicineId: 'MED-001', name: 'Paracetamol', dose: '500 mg', frequency: '3 times daily', duration: '5 days', quantity: 15, instructions: 'After food, for fever/pain' },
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
      issuedBy: 'U-PHARM-1', issuedAt: addDays(-42, 16, 0),
    },
    {
      id: 'ISS-000002', prescriptionId: 'RX-000002', patientId: 'SH-000001',
      items: [
        { medicineId: 'MED-007', name: 'Tamoxifen', batch: 'TMX-2402', quantity: 20 },
      ],
      issuedBy: 'U-PHARM-1', issuedAt: addDays(-21, 15, 30),
    },
    {
      id: 'ISS-000003', prescriptionId: 'RX-000003', patientId: 'SH-000001',
      items: [
        { medicineId: 'MED-006', name: 'Ondansetron', batch: 'OND-2408', quantity: 10 },
        { medicineId: 'MED-001', name: 'Paracetamol', batch: 'PCM-2410', quantity: 15 },
      ],
      issuedBy: 'U-PHARM-1', issuedAt: addDays(-6, 16, 0),
    },
  ]

  // ===== Radiology (§3) — one historical verified study, one awaiting Demo
  // Forward from Doctor to Radiology, exactly like the Lab/Pharmacy pattern. =====
  const radiologyOrders = [
    {
      id: 'RAD-000001', patientId: 'SH-000001', doctorId: 'U-DOC-1', consultationId: 'CON-000001',
      studyType: 'X-Ray', bodyPart: 'Chest', priority: 'Routine',
      notes: 'Baseline chest X-ray before starting chemotherapy.',
      status: 'Verified', createdAt: addDays(-42, 10, 47), notifiedRadiology: true,
      scheduledAt: addDays(-42, 13, 30),
    },
    {
      id: 'RAD-000002', patientId: 'SH-000005', doctorId: 'U-DOC-1', consultationId: null,
      studyType: 'CT Scan', bodyPart: 'Abdomen', priority: 'Urgent',
      notes: 'Routine screening follow-up.',
      status: 'Pending', createdAt: addDays(-1, 15, 5), notifiedRadiology: false,
    },
  ]

  const files = [
    {
      id: 'FILE-000001', name: 'chest-xray-baseline.png', type: 'image/png', size: 1284,
      dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      uploadedBy: 'U-RAD-1', uploadedAt: addDays(-42, 14, 0),
      patientId: 'SH-000001', relatedType: 'radiologyOrder', relatedId: 'RAD-000001',
    },
  ]

  const radiologyReports = [
    {
      id: 'RADREP-000001', radiologyOrderId: 'RAD-000001', patientId: 'SH-000001', studyType: 'X-Ray',
      findings: 'Lungs clear bilaterally. No focal consolidation, effusion or pneumothorax. Heart size normal.',
      impression: 'No acute cardiopulmonary abnormality. Suitable baseline for chemotherapy monitoring.',
      radiologist: 'Zarina Nazarova', status: 'Verified',
      fileIds: ['FILE-000001'],
      createdAt: addDays(-42, 13, 45), verifiedAt: addDays(-42, 14, 0),
    },
  ]

  // ===== IPD / Ward (§1B) — two admitted patients with vitals + notes. =====
  const ipdAdmissions = [
    {
      id: 'ADM-000001', patientId: 'SH-000005', bedId: BEDS.find(b => b.wardId === 'WARD-ONC').id,
      attendingDoctorId: 'U-DOC-1', diagnosis: 'Post-op monitoring, colorectal resection.',
      status: 'Admitted', admittedBy: 'U-NURSE-1',
      admissionDate: addDays(-2, 11, 0), dischargeDate: null, createdAt: addDays(-2, 11, 0),
    },
    {
      id: 'ADM-000002', patientId: 'SH-000004', bedId: BEDS.find(b => b.wardId === 'WARD-PED').id,
      attendingDoctorId: 'U-DOC-4', diagnosis: 'Severe dehydration, IV fluid therapy.',
      status: 'Admitted', admittedBy: 'U-NURSE-1',
      admissionDate: addDays(-1, 9, 30), dischargeDate: null, createdAt: addDays(-1, 9, 30),
    },
  ]

  const vitals = [
    { id: 'VIT-000001', admissionId: 'ADM-000001', patientId: 'SH-000005', temperature: '37.1', bloodPressure: '128/82', pulse: '78', spo2: '97', respirationRate: '16', recordedBy: 'U-NURSE-1', recordedAt: addDays(-2, 12, 0) },
    { id: 'VIT-000002', admissionId: 'ADM-000001', patientId: 'SH-000005', temperature: '37.4', bloodPressure: '130/84', pulse: '82', spo2: '96', respirationRate: '17', recordedBy: 'U-NURSE-1', recordedAt: addDays(-1, 8, 0) },
    { id: 'VIT-000003', admissionId: 'ADM-000001', patientId: 'SH-000005', temperature: '36.9', bloodPressure: '126/80', pulse: '76', spo2: '98', respirationRate: '15', recordedBy: 'U-NURSE-1', recordedAt: addDays(0, 7, 30) },
    { id: 'VIT-000004', admissionId: 'ADM-000002', patientId: 'SH-000004', temperature: '38.2', bloodPressure: '96/60', pulse: '110', spo2: '97', respirationRate: '22', recordedBy: 'U-NURSE-1', recordedAt: addDays(-1, 10, 0) },
    { id: 'VIT-000005', admissionId: 'ADM-000002', patientId: 'SH-000004', temperature: '37.5', bloodPressure: '100/64', pulse: '98', spo2: '98', respirationRate: '20', recordedBy: 'U-NURSE-1', recordedAt: addDays(0, 8, 0) },
  ]

  const nursingNotes = [
    { id: 'NNOTE-000001', admissionId: 'ADM-000001', patientId: 'SH-000005', note: 'Patient resting comfortably, surgical site clean and dry, no signs of infection.', recordedBy: 'U-NURSE-1', recordedAt: addDays(-1, 8, 5) },
    { id: 'NNOTE-000002', admissionId: 'ADM-000002', patientId: 'SH-000004', note: 'IV fluids running as ordered, child more alert and taking oral fluids in small amounts.', recordedBy: 'U-NURSE-1', recordedAt: addDays(0, 8, 5) },
  ]

  // ===== Hospital Inventory (§4) — general assets, kept separate from the
  // pharmacy medicine inventory in demo/data/inventory.js. =====
  const hospitalInventory = [
    { id: 'AST-000001', name: 'Hospital Bed (Electric)', category: 'Medical Equipment', quantity: 40, available: 28, inUse: 10, damaged: 1, underMaintenance: 1, unit: 'Unit', location: 'Ward Storage', department: 'Nursing', condition: 'Good', supplier: 'MedFurnish Tajikistan', purchaseDate: '2024-02-10', minStock: 10, notes: '', lastUpdated: addDays(-5, 9, 0) },
    { id: 'AST-000002', name: 'Wheelchair', category: 'Mobility Equipment', quantity: 15, available: 10, inUse: 4, damaged: 1, underMaintenance: 0, unit: 'Unit', location: 'Reception Storage', department: 'Reception', condition: 'Good', supplier: 'Central Asia MedSupply', purchaseDate: '2023-11-05', minStock: 5, notes: '', lastUpdated: addDays(-10, 9, 0) },
    { id: 'AST-000003', name: 'Patient Monitor', category: 'Medical Equipment', quantity: 12, available: 5, inUse: 6, damaged: 1, underMaintenance: 0, unit: 'Unit', location: 'Oncology Ward', department: 'Oncology', condition: 'Good', supplier: 'MedFurnish Tajikistan', purchaseDate: '2024-05-20', minStock: 4, notes: '', lastUpdated: addDays(-3, 9, 0) },
    { id: 'AST-000004', name: 'Office Desk', category: 'Furniture', quantity: 25, available: 20, inUse: 5, damaged: 0, underMaintenance: 0, unit: 'Unit', location: 'Admin Block', department: 'Administration', condition: 'Good', supplier: 'Dushanbe Office Supplies', purchaseDate: '2022-08-01', minStock: 5, notes: '', lastUpdated: addDays(-30, 9, 0) },
    { id: 'AST-000005', name: 'Desktop Computer', category: 'Electronics', quantity: 30, available: 6, inUse: 22, damaged: 1, underMaintenance: 1, unit: 'Unit', location: 'IT Storage', department: 'Administration', condition: 'Good', supplier: 'TechPoint Dushanbe', purchaseDate: '2023-03-15', minStock: 5, notes: '', lastUpdated: addDays(-7, 9, 0) },
    { id: 'AST-000006', name: 'Bedsheet Set', category: 'Linen', quantity: 200, available: 40, inUse: 150, damaged: 10, underMaintenance: 0, unit: 'Set', location: 'Linen Room', department: 'Housekeeping', condition: 'Fair', supplier: 'Tajik Textile Co.', purchaseDate: '2024-01-10', minStock: 50, notes: 'High turnover item, restock monthly.', lastUpdated: addDays(-2, 9, 0) },
    { id: 'AST-000007', name: 'Oxygen Cylinder', category: 'Medical Equipment', quantity: 18, available: 12, inUse: 5, damaged: 0, underMaintenance: 1, unit: 'Unit', location: 'Ward Storage', department: 'Nursing', condition: 'Good', supplier: 'MedFurnish Tajikistan', purchaseDate: '2024-06-01', minStock: 6, notes: '', lastUpdated: addDays(-1, 9, 0) },
    { id: 'AST-000008', name: 'Visitor Chair', category: 'Furniture', quantity: 60, available: 45, inUse: 15, damaged: 0, underMaintenance: 0, unit: 'Unit', location: 'General Ward', department: 'Nursing', condition: 'Good', supplier: 'Dushanbe Office Supplies', purchaseDate: '2023-09-01', minStock: 10, notes: '', lastUpdated: addDays(-14, 9, 0) },
  ]

  const hospitalInventoryTransactions = [
    { id: 'HTXN-000001', itemId: 'AST-000001', item: 'Hospital Bed (Electric)', type: 'Stock Added', quantity: 40, location: 'Ward Storage', department: 'Nursing', performedBy: 'U-ADMIN-1', notes: 'Initial procurement.', at: addDays(-90, 9, 0) },
    { id: 'HTXN-000002', itemId: 'AST-000003', item: 'Patient Monitor', type: 'Marked Damaged', quantity: 1, location: 'Oncology Ward', department: 'Oncology', performedBy: 'U-NURSE-1', notes: 'Screen cracked, sent for assessment.', at: addDays(-3, 10, 0) },
    { id: 'HTXN-000003', itemId: 'AST-000005', item: 'Desktop Computer', type: 'Assigned to Department', quantity: 3, location: 'Admin Block', department: 'Administration', performedBy: 'U-ADMIN-1', notes: 'Assigned to reception front desk.', at: addDays(-7, 9, 0) },
  ]

  // ===== Billing (§2) — one paid historical bill, one unpaid bill for the
  // current visit (mirrors the $100/5%/$105 tax example from the spec). =====
  const bills = [
    {
      id: 'BILL-000001', patientId: 'SH-000001', visitId: 'APT-000001',
      items: [
        { id: 'BLI-1', description: 'Consultation Charges', amount: 60 },
        { id: 'BLI-2', description: 'Laboratory Charges — CBC', amount: 25 },
        { id: 'BLI-3', description: 'Medicines — Ondansetron, Paracetamol', amount: 15 },
      ],
      subtotal: 100, discount: 0, taxRate: 5, taxAmount: 5, total: 105, amountPaid: 105, balance: 0,
      status: 'Paid', createdBy: 'U-BILL-1', createdAt: addDays(-42, 16, 30),
    },
    {
      id: 'BILL-000002', patientId: 'SH-000001', visitId: 'APT-000006',
      items: [
        { id: 'BLI-4', description: 'Consultation Charges', amount: 60 },
        { id: 'BLI-5', description: 'Laboratory Charges — CBC', amount: 25 },
        { id: 'BLI-6', description: 'Medicines — Paracetamol', amount: 5 },
      ],
      subtotal: 90, discount: 5, taxRate: 5, taxAmount: 4.25, total: 89.25, amountPaid: 0, balance: 89.25,
      status: 'Unpaid', createdBy: 'U-BILL-1', createdAt: addDays(0, 8, 35),
    },
  ]

  const payments = [
    { id: 'PAY-000001', billId: 'BILL-000001', patientId: 'SH-000001', amount: 105, method: 'Cash', recordedBy: 'U-BILL-1', recordedAt: addDays(-42, 16, 30) },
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
    {
      id: 'TSK-000004', title: 'Hourly vitals round — Oncology Ward',
      description: 'Record vitals for all admitted patients in the Oncology Ward.',
      assignedTo: 'U-NURSE-1', department: 'Oncology', patientId: 'SH-000005',
      priority: 'High', dueDate: addDays(0, 12, 0).slice(0, 10), status: 'Pending',
      createdBy: 'U-ADMIN-1', createdAt: addDays(0, 7, 0), comments: [],
    },
  ]

  const notifications = [
    { id: 'NTF-000001', userId: 'U-PAT-1', message: 'Your appointment with Dr. Ahmed Rahman is confirmed for today at 10:30.', createdAt: addDays(-2, 9, 5), read: true, link: '/patient' },
    { id: 'NTF-000002', userId: 'U-DOC-1', message: 'New patient appointment received for today, 10:30.', createdAt: addDays(-2, 9, 6), read: true, link: '/doctor' },
    { id: 'NTF-000003', userId: 'U-ADMIN-1', message: 'New patient registered: Gulnora Sharipova (SH-000006).', createdAt: addDays(0, 8, 30), read: false, link: '/admin/patients' },
  ]

  const auditLogs = [
    { id: 'AUD-000001', action: 'Patient Created', entity: 'Patient', entityId: 'SH-000001', by: 'Nilufar Qodirova', byRole: 'receptionist', at: addDays(-43, 8, 40) },
    { id: 'AUD-000002', action: 'Appointment Created', entity: 'Appointment', entityId: 'APT-000001', by: 'Nilufar Qodirova', byRole: 'receptionist', at: addDays(-43, 9, 0) },
    { id: 'AUD-000003', action: 'Consultation Completed', entity: 'Consultation', entityId: 'CON-000001', by: 'Dr. Ahmed Rahman', byRole: 'doctor', at: addDays(-42, 10, 45) },
    { id: 'AUD-000004', action: 'Lab Order Created', entity: 'LabOrder', entityId: 'LAB-000001', by: 'Dr. Ahmed Rahman', byRole: 'doctor', at: addDays(-42, 10, 46) },
    { id: 'AUD-000005', action: 'Lab Report Verified', entity: 'LabReport', entityId: 'REP-000001', by: 'Karim Boronov', byRole: 'lab', at: addDays(-42, 14, 0) },
    { id: 'AUD-000006', action: 'Prescription Created', entity: 'Prescription', entityId: 'RX-000001', by: 'Dr. Ahmed Rahman', byRole: 'doctor', at: addDays(-42, 10, 50) },
    { id: 'AUD-000007', action: 'Medicine Issued', entity: 'Prescription', entityId: 'RX-000001', by: 'Dilnoza Yusupova', byRole: 'pharmacist', at: addDays(-42, 16, 0) },
    { id: 'AUD-000008', action: 'Consultation Completed', entity: 'Consultation', entityId: 'CON-000002', by: 'Dr. Ahmed Rahman', byRole: 'doctor', at: addDays(-35, 10, 40) },
    { id: 'AUD-000009', action: 'Consultation Completed', entity: 'Consultation', entityId: 'CON-000003', by: 'Dr. Ahmed Rahman', byRole: 'doctor', at: addDays(-28, 11, 30) },
    { id: 'AUD-000010', action: 'Lab Order Created', entity: 'LabOrder', entityId: 'LAB-000002', by: 'Dr. Ahmed Rahman', byRole: 'doctor', at: addDays(-28, 11, 31) },
    { id: 'AUD-000011', action: 'Lab Report Verified', entity: 'LabReport', entityId: 'REP-000002', by: 'Karim Boronov', byRole: 'lab', at: addDays(-28, 15, 0) },
    { id: 'AUD-000012', action: 'Consultation Completed', entity: 'Consultation', entityId: 'CON-000004', by: 'Dr. Ahmed Rahman', byRole: 'doctor', at: addDays(-21, 10, 35) },
    { id: 'AUD-000013', action: 'Prescription Created', entity: 'Prescription', entityId: 'RX-000002', by: 'Dr. Ahmed Rahman', byRole: 'doctor', at: addDays(-21, 10, 40) },
    { id: 'AUD-000014', action: 'Medicine Issued', entity: 'Prescription', entityId: 'RX-000002', by: 'Dilnoza Yusupova', byRole: 'pharmacist', at: addDays(-21, 15, 30) },
    { id: 'AUD-000015', action: 'Consultation Completed', entity: 'Consultation', entityId: 'CON-000005', by: 'Dr. Ahmed Rahman', byRole: 'doctor', at: addDays(-6, 10, 45) },
    { id: 'AUD-000016', action: 'Lab Order Created', entity: 'LabOrder', entityId: 'LAB-000003', by: 'Dr. Ahmed Rahman', byRole: 'doctor', at: addDays(-6, 10, 46) },
    { id: 'AUD-000017', action: 'Lab Report Verified', entity: 'LabReport', entityId: 'REP-000003', by: 'Karim Boronov', byRole: 'lab', at: addDays(-6, 14, 0) },
    { id: 'AUD-000018', action: 'Prescription Created', entity: 'Prescription', entityId: 'RX-000003', by: 'Dr. Ahmed Rahman', byRole: 'doctor', at: addDays(-6, 10, 50) },
    { id: 'AUD-000019', action: 'Medicine Issued', entity: 'Prescription', entityId: 'RX-000003', by: 'Dilnoza Yusupova', byRole: 'pharmacist', at: addDays(-6, 16, 0) },
    { id: 'AUD-000020', action: 'Patient Created', entity: 'Patient', entityId: 'SH-000006', by: 'Nilufar Qodirova', byRole: 'receptionist', at: addDays(0, 8, 30) },
  ]

  const inventoryTransactions = [
    { id: 'TXN-000001', medicineId: 'MED-002', medicine: 'Amoxicillin', batch: 'AMX-2401', type: 'Stock Added', quantity: 38, previousStock: 0, newStock: 38, performedBy: 'U-PHARM-1', patientId: null, at: addDays(-90, 9, 0) },
    { id: 'TXN-000002', medicineId: 'MED-006', medicine: 'Ondansetron', batch: 'OND-2408', type: 'Medicine Issued', quantity: -10, previousStock: 110, newStock: 100, performedBy: 'U-PHARM-1', patientId: 'SH-000001', at: addDays(-42, 16, 0) },
    { id: 'TXN-000003', medicineId: 'MED-001', medicine: 'Paracetamol', batch: 'PCM-2410', type: 'Medicine Issued', quantity: -15, previousStock: 450, newStock: 435, performedBy: 'U-PHARM-1', patientId: 'SH-000001', at: addDays(-42, 16, 0) },
    { id: 'TXN-000004', medicineId: 'MED-007', medicine: 'Tamoxifen', batch: 'TMX-2402', type: 'Medicine Issued', quantity: -20, previousStock: 80, newStock: 60, performedBy: 'U-PHARM-1', patientId: 'SH-000001', at: addDays(-21, 15, 30) },
    { id: 'TXN-000005', medicineId: 'MED-004', medicine: 'Metformin', batch: 'MET-2312', type: 'Expired', quantity: -5, previousStock: 20, newStock: 15, performedBy: 'U-PHARM-1', patientId: null, at: addDays(-10, 9, 0) },
    { id: 'TXN-000006', medicineId: 'MED-006', medicine: 'Ondansetron', batch: 'OND-2408', type: 'Medicine Issued', quantity: -10, previousStock: 100, newStock: 90, performedBy: 'U-PHARM-1', patientId: 'SH-000001', at: addDays(-6, 16, 0) },
    { id: 'TXN-000007', medicineId: 'MED-001', medicine: 'Paracetamol', batch: 'PCM-2410', type: 'Medicine Issued', quantity: -15, previousStock: 435, newStock: 420, performedBy: 'U-PHARM-1', patientId: 'SH-000001', at: addDays(-6, 16, 0) },
  ]

  return {
    patients, doctors: allDoctors, appointments, consultations,
    labOrders, labReports, prescriptions, medicineIssues,
    inventory: initialInventory, inventoryTransactions, tasks, notifications, auditLogs,
    radiologyOrders, radiologyReports, files,
    ipdAdmissions, vitals, nursingNotes,
    hospitalInventory, hospitalInventoryTransactions,
    bills, payments,
    accounts: [], // dynamically-created patient login accounts — see blueprint §5
    counter: 8, // last used patient/mrn sequence number
  }
}
