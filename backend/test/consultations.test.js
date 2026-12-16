import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestDb, stopTestDb } from './helpers/testServer.js';
import { createClient } from './helpers/httpClient.js';

let app;
let server;
let client;
let connectDB;
let seedAdmin;
let Appointment;
let Visit;
let Consultation;
let baseUrl;

const ADMIN_EMAIL = 'admin@shafran.test';
const ADMIN_PASSWORD = 'SuperSecretAdminPass1!';

let adminToken;
let receptionistToken;
let workerToken;
let doctorAToken;
let doctorBToken;
let doctorAId;
let doctorBId;
let patientOneId;
let patientTwoId;
let patientAlphaToken;
let patientAlphaId;
let patientBravoToken;
let patientBravoId;

const dateNDaysFromNow = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

const checkInNewVisit = async (token, patientId, doctorId, daysFromNow, time) => {
  const create = await client.post('/api/appointments', {
    token,
    body: { patientId, doctorId, date: dateNDaysFromNow(daysFromNow), time, appointmentType: 'Offline' },
  });
  assert.equal(create.status, 201);
  const id = create.body.data.appointment._id;
  await client.patch(`/api/appointments/${id}/status`, { token, body: { status: 'Confirmed' } });
  const checkin = await client.patch(`/api/appointments/${id}/status`, { token, body: { status: 'Arrived' } });
  assert.equal(checkin.status, 200);
  return checkin.body.data.appointment.visitId;
};

before(async () => {
  await startTestDb();

  process.env.ADMIN_EMAIL = ADMIN_EMAIL;
  process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
  process.env.ADMIN_NAME = 'Test Admin';

  ({ default: app } = await import('../src/app.js'));
  ({ connectDB } = await import('../src/config/db.js'));
  ({ seedAdmin } = await import('../src/seed/seedAdmin.js'));
  ({ Appointment } = await import('../src/models/Appointment.js'));
  ({ Visit } = await import('../src/models/Visit.js'));
  ({ Consultation } = await import('../src/models/Consultation.js'));

  await connectDB();
  await seedAdmin();

  server = app.listen(0);
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
  client = createClient(baseUrl);

  const adminLogin = await client.post('/api/auth/login', {
    body: { identifier: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    withCookie: false,
  });
  adminToken = adminLogin.body.data.accessToken;

  const makeStaff = async (role, email, tempPassword) => {
    const createRes = await client.post('/api/users', {
      token: adminToken,
      body: { name: `${role} User`, email, role, tempPassword },
    });
    assert.equal(createRes.status, 201);
    const loginRes = await client.post('/api/auth/login', {
      body: { identifier: email, password: tempPassword },
      withCookie: false,
    });
    return { id: createRes.body.data.user._id, token: loginRes.body.data.accessToken };
  };

  const receptionist = await makeStaff('receptionist', 'reception@shafran.test', 'ReceptionTempPass1!');
  receptionistToken = receptionist.token;

  const worker = await makeStaff('worker', 'worker@shafran.test', 'WorkerTempPass1!');
  workerToken = worker.token;

  const doctorA = await makeStaff('doctor', 'doctor.a@shafran.test', 'DoctorATempPass1!');
  doctorAToken = doctorA.token;
  doctorAId = doctorA.id;

  const doctorB = await makeStaff('doctor', 'doctor.b@shafran.test', 'DoctorBTempPass1!');
  doctorBToken = doctorB.token;
  doctorBId = doctorB.id;

  const patientOneRes = await client.post('/api/patients', {
    token: adminToken,
    body: { name: 'Patient One', gender: 'Male', phone: '+992703000001' },
  });
  patientOneId = patientOneRes.body.data.patient._id;

  const patientTwoRes = await client.post('/api/patients', {
    token: adminToken,
    body: { name: 'Patient Two', gender: 'Female', phone: '+992703000002' },
  });
  patientTwoId = patientTwoRes.body.data.patient._id;

  const regAlpha = await client.post('/api/auth/register-patient', {
    body: {
      patientForm: { name: 'Portal Alpha', gender: 'Male', phone: '+992703100001', email: 'consult.alpha@example.test' },
      accountForm: { password: 'PortalAlphaPass1!' },
    },
    withCookie: false,
  });
  patientAlphaId = regAlpha.body.data.patient._id;
  const loginAlpha = await client.post('/api/auth/login', {
    body: { identifier: 'consult.alpha@example.test', password: 'PortalAlphaPass1!' },
    withCookie: false,
  });
  patientAlphaToken = loginAlpha.body.data.accessToken;

  const regBravo = await client.post('/api/auth/register-patient', {
    body: {
      patientForm: { name: 'Portal Bravo', gender: 'Female', phone: '+992703100002', email: 'consult.bravo@example.test' },
      accountForm: { password: 'PortalBravoPass1!' },
    },
    withCookie: false,
  });
  patientBravoId = regBravo.body.data.patient._id;
  const loginBravo = await client.post('/api/auth/login', {
    body: { identifier: 'consult.bravo@example.test', password: 'PortalBravoPass1!' },
    withCookie: false,
  });
  patientBravoToken = loginBravo.body.data.accessToken;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await stopTestDb();
});

// ---------------------------------------------------------------------------
// 22-25. Foundation from Steps 1-4 still works
// ---------------------------------------------------------------------------

test('22. Step 1 health endpoint still works', async () => {
  const res = await client.get('/api/health');
  assert.equal(res.status, 200);
});

test('23. Step 2 authentication still works', async () => {
  const res = await client.get('/api/auth/me', { token: adminToken });
  assert.equal(res.status, 200);
});

test('24. Step 3 patient APIs still work', async () => {
  const res = await client.get(`/api/patients/${patientOneId}`, { token: adminToken });
  assert.equal(res.status, 200);
});

test('25. Step 4 appointment/visit APIs still work', async () => {
  const res = await client.get('/api/appointments', { token: receptionistToken });
  assert.equal(res.status, 200);
});

// ---------------------------------------------------------------------------
// 1-2. Creation authorization
// ---------------------------------------------------------------------------

let visitOneId;
let consultationOneId;

test('1. Authorized doctor can create consultation', async () => {
  visitOneId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 1, '10:00');

  const res = await client.post('/api/consultations', {
    token: doctorAToken,
    body: {
      visitId: visitOneId,
      chiefComplaint: 'Headache and mild fever for 2 days',
      symptoms: 'Headache, fatigue',
      diagnoses: [{ name: 'Viral fever', type: 'Provisional' }],
      treatmentPlan: 'Rest and hydration',
    },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.consultation.status, 'Draft');
  assert.equal(res.body.data.consultation.doctorId, doctorAId);
  assert.equal(res.body.data.consultation.patientId, patientOneId);
  consultationOneId = res.body.data.consultation._id;
});

test('2. Unauthorized user cannot create consultation', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 2, '09:00');
  const res = await client.post('/api/consultations', {
    token: workerToken,
    body: { visitId, chiefComplaint: 'Should not be created' },
  });
  assert.equal(res.status, 403);
});

// ---------------------------------------------------------------------------
// 3-4. Clinical history / role access
// ---------------------------------------------------------------------------

test('3. Doctor can access authorized patient clinical history', async () => {
  const res = await client.get(`/api/patients/${patientOneId}/clinical-history`, { token: doctorAToken });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.history.length > 0);
  const withConsultation = res.body.data.history.find((h) => h.consultations.length > 0);
  assert.ok(withConsultation);
});

test('3b. Step 16 audit fix: a doctor with no part in the patient\'s care sees no visits/consultations in clinical history (was previously unscoped)', async () => {
  const res = await client.get(`/api/patients/${patientOneId}/clinical-history`, { token: doctorBToken });
  assert.equal(res.status, 200);
  // doctorB never treated patientOne (only doctorA has, in test #1/#3 above) —
  // the endpoint must not leak doctorA's visits/consultations to doctorB.
  assert.equal(res.body.data.history.length, 0);
});

test('4. Unauthorized role cannot access consultation', async () => {
  const res = await client.get(`/api/consultations/${consultationOneId}`, { token: receptionistToken });
  assert.equal(res.status, 403);
});

// ---------------------------------------------------------------------------
// 5-6. Patient ownership / IDOR
// ---------------------------------------------------------------------------

let alphaVisitId;
let alphaConsultationId;

test('setup: consultation for a self-registered patient', async () => {
  alphaVisitId = await checkInNewVisit(receptionistToken, patientAlphaId, doctorAId, 1, '11:00');
  const res = await client.post('/api/consultations', {
    token: doctorAToken,
    body: { visitId: alphaVisitId, chiefComplaint: 'Routine check-in' },
  });
  assert.equal(res.status, 201);
  alphaConsultationId = res.body.data.consultation._id;
});

test('5. Patient can access own authorized consultation', async () => {
  const res = await client.get(`/api/consultations/${alphaConsultationId}`, { token: patientAlphaToken });
  assert.equal(res.status, 200);
});

test('6. Patient cannot access another patient consultation', async () => {
  const res = await client.get(`/api/consultations/${alphaConsultationId}`, { token: patientBravoToken });
  assert.equal(res.status, 404);
});

// ---------------------------------------------------------------------------
// 7-10. Doctor scoping / relationship integrity
// ---------------------------------------------------------------------------

test('7. Doctor cannot reach unrelated patient by manipulating query patientId', async () => {
  const res = await client.get(`/api/consultations?patientId=${patientOneId}`, { token: doctorBToken });
  assert.equal(res.status, 200);
  // doctorB is forced-scoped to their own doctorId regardless of the
  // patientId query param — must not see doctorA's patient's consultation.
  assert.ok(res.body.data.items.every((c) => c.doctorId === doctorBId));
  assert.ok(!res.body.data.items.some((c) => c._id === consultationOneId));
});

test('8. Doctor cannot create consultation linked to another doctor assigned visit', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientTwoId, doctorAId, 3, '10:00');
  const res = await client.post('/api/consultations', {
    token: doctorBToken,
    body: { visitId, chiefComplaint: 'Attempting cross-doctor consultation' },
  });
  assert.equal(res.status, 403);
});

test('9. patientId/visitId mismatch is rejected', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 4, '10:00');
  const res = await client.post('/api/consultations', {
    token: doctorAToken,
    body: { visitId, patientId: patientTwoId, chiefComplaint: 'Mismatched patient id' },
  });
  assert.equal(res.status, 400);
});

test('10. doctorId manipulation is rejected (ignored, not trusted)', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 5, '10:00');
  const res = await client.post('/api/consultations', {
    token: doctorAToken,
    body: { visitId, doctorId: doctorBId, chiefComplaint: 'Attempting doctorId spoof' },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.consultation.doctorId, doctorAId);
  assert.notEqual(res.body.data.consultation.doctorId, doctorBId);
});

// ---------------------------------------------------------------------------
// 11-15. Lifecycle: update, finalize, lock, amend
// ---------------------------------------------------------------------------

test('11. Current (Draft) consultation can be updated', async () => {
  const res = await client.patch(`/api/consultations/${consultationOneId}`, {
    token: doctorAToken,
    body: { assessment: 'Likely viral illness, reassess in 48h', status: 'In Progress' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.consultation.status, 'In Progress');
});

test('12. Consultation can be finalized', async () => {
  const res = await client.patch(`/api/consultations/${consultationOneId}/finalize`, { token: doctorAToken });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.consultation.status, 'Finalized');
  assert.ok(res.body.data.consultation.finalizedAt);
  assert.equal(res.body.data.consultation.finalizedBy, doctorAId);
});

test('13. Finalized consultation cannot be silently modified', async () => {
  const res = await client.patch(`/api/consultations/${consultationOneId}`, {
    token: doctorAToken,
    body: { assessment: 'Trying to silently overwrite history' },
  });
  assert.equal(res.status, 409);

  const check = await Consultation.findById(consultationOneId);
  assert.notEqual(check.assessment, 'Trying to silently overwrite history');
});

test('14. Invalid status transition is rejected (double finalize)', async () => {
  const res = await client.patch(`/api/consultations/${consultationOneId}/finalize`, { token: doctorAToken });
  assert.equal(res.status, 400);
});

test('15. Amendment preserves historical data', async () => {
  const before = await Consultation.findById(consultationOneId);
  const originalAssessment = before.assessment;

  const res = await client.patch(`/api/consultations/${consultationOneId}/amend`, {
    token: doctorAToken,
    body: { reason: 'Corrected assessment after lab review', changes: { assessment: 'Confirmed bacterial infection' } },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.consultation.status, 'Amended');
  assert.equal(res.body.data.consultation.assessment, 'Confirmed bacterial infection');
  assert.equal(res.body.data.consultation.amendments.length, 1);
  assert.equal(res.body.data.consultation.amendments[0].previousValues.assessment, originalAssessment);
  assert.equal(res.body.data.consultation.amendments[0].reason, 'Corrected assessment after lab review');
});

// ---------------------------------------------------------------------------
// 16-19. Validation / injection / mass assignment
// ---------------------------------------------------------------------------

test('16. Diagnosis validation works', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 6, '10:00');
  const res = await client.post('/api/consultations', {
    token: doctorAToken,
    body: { visitId, chiefComplaint: 'Test', diagnoses: [{ type: 'Provisional' }] }, // missing required name
  });
  assert.equal(res.status, 400);
});

test('17. Follow-up fields validate correctly', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 7, '10:00');
  const res = await client.post('/api/consultations', {
    token: doctorAToken,
    body: { visitId, chiefComplaint: 'Test', followUpDate: 'not-a-date' },
  });
  assert.equal(res.status, 400);
});

test('18. NoSQL injection attempts fail', async () => {
  const res = await client.post('/api/consultations', {
    token: doctorAToken,
    body: { visitId: { $gt: '' }, chiefComplaint: 'Injection attempt' },
  });
  assert.equal(res.status, 400);

  const queryRes = await client.get('/api/consultations?status[$ne]=null', { token: doctorAToken });
  assert.equal(queryRes.status, 400);
});

test('19a. Mass assignment: unrecognized fields are silently stripped, not applied', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 8, '10:00');
  const res = await client.post('/api/consultations', {
    token: doctorAToken,
    body: {
      visitId,
      chiefComplaint: 'Mass assignment attempt',
      finalizedAt: '2000-01-01T00:00:00.000Z',
      finalizedBy: '000000000000000000000000',
      createdBy: '000000000000000000000000',
    },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.consultation.status, 'Draft');
  assert.equal(res.body.data.consultation.finalizedAt, undefined);
  assert.equal(res.body.data.consultation.finalizedBy, undefined);
});

test('19b. Mass assignment: an out-of-range status value is rejected outright, not coerced', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 9, '10:00');
  const res = await client.post('/api/consultations', {
    token: doctorAToken,
    body: { visitId, chiefComplaint: 'Attempt to create pre-finalized', status: 'Finalized' },
  });
  assert.equal(res.status, 400);

  const consultations = await Consultation.find({ visitId });
  assert.equal(consultations.length, 0, 'no consultation should have been created');
});

// ---------------------------------------------------------------------------
// 20. No sensitive fields leaked
// ---------------------------------------------------------------------------

test('20. No password/authentication fields ever appear on a consultation response', async () => {
  const res = await client.get(`/api/consultations/${consultationOneId}`, { token: doctorAToken });
  const text = JSON.stringify(res.body);
  assert.ok(!text.includes('passwordHash'));
  assert.ok(!text.includes('"pin"'));
});

// ---------------------------------------------------------------------------
// Step 3: Doctor-Controlled Patient-Facing Consultation Report Tests
// ---------------------------------------------------------------------------

let reportConsultationId;
let reportVisitId;

test('21. Doctor can update patient report configuration', async () => {
  reportVisitId = await checkInNewVisit(receptionistToken, patientAlphaId, doctorAId, 10, '14:00');

  const createRes = await client.post('/api/consultations', {
    token: doctorAToken,
    body: {
      visitId: reportVisitId,
      chiefComplaint: 'Chest pain and cough',
      history: 'Hypertension for 5 years',
      examination: 'BP 130/80, HR 72',
      assessment: 'Mild bronchitis',
      diagnosisNotes: 'Acute Bronchitis',
      treatmentPlan: 'Amoxicillin 500mg',
      doctorNotes: 'INTERNAL CONFIDENTIAL ANALYSIS: Patient appears anxious',
    },
  });
  assert.equal(createRes.status, 201);
  reportConsultationId = createRes.body.data.consultation._id;

  const configRes = await client.patch(`/api/consultations/${reportConsultationId}/patient-report-config`, {
    token: doctorAToken,
    body: {
      sharedSections: ['patientInfo', 'visitInfo', 'diagnosis', 'prescription', 'treatmentPlan', 'followUp', 'doctorInfo'],
    },
  });
  assert.equal(configRes.status, 200);
  assert.deepEqual(configRes.body.data.consultation.patientReportConfig.sharedSections, [
    'patientInfo', 'visitInfo', 'diagnosis', 'prescription', 'treatmentPlan', 'followUp', 'doctorInfo',
  ]);
});

test('22. Report config validation: deduplication and unknown keys handling', async () => {
  const dupRes = await client.patch(`/api/consultations/${reportConsultationId}/patient-report-config`, {
    token: doctorAToken,
    body: {
      sharedSections: ['patientInfo', 'patientInfo', 'diagnosis', 'diagnosis'],
    },
  });
  assert.equal(dupRes.status, 200);
  assert.deepEqual(dupRes.body.data.consultation.patientReportConfig.sharedSections, ['patientInfo', 'diagnosis']);

  const unknownRes = await client.patch(`/api/consultations/${reportConsultationId}/patient-report-config`, {
    token: doctorAToken,
    body: {
      sharedSections: ['patientInfo', 'invalidUnknownSectionKey'],
    },
  });
  assert.equal(unknownRes.status, 400);

  const invalidBodyRes = await client.patch(`/api/consultations/${reportConsultationId}/patient-report-config`, {
    token: doctorAToken,
    body: { sharedSections: 'not-an-array' },
  });
  assert.equal(invalidBodyRes.status, 400);
});

test('23. Authorization & IDOR: Patients and unauthorized doctors cannot modify report config', async () => {
  const patientRes = await client.patch(`/api/consultations/${reportConsultationId}/patient-report-config`, {
    token: patientAlphaToken,
    body: { sharedSections: ['patientInfo'] },
  });
  assert.equal(patientRes.status, 403);

  const otherDoctorRes = await client.patch(`/api/consultations/${reportConsultationId}/patient-report-config`, {
    token: doctorBToken,
    body: { sharedSections: ['patientInfo'] },
  });
  assert.equal(otherDoctorRes.status, 404);
});

test('24. Patient Data Filtering: Unshared sections and doctorNotes are excluded on backend', async () => {
  // Configure only: patientInfo, visitInfo, diagnosis, treatmentPlan
  await client.patch(`/api/consultations/${reportConsultationId}/patient-report-config`, {
    token: doctorAToken,
    body: { sharedSections: ['patientInfo', 'visitInfo', 'diagnosis', 'treatmentPlan'] },
  });

  // Patient fetches their report:
  const res = await client.get(`/api/patients/consultations/${reportConsultationId}/report`, {
    token: patientAlphaToken,
  });
  assert.equal(res.status, 200);
  const report = res.body.data.report;
  assert.ok(report.sections.patientInfo);
  assert.ok(report.sections.visitInfo);
  assert.ok(report.sections.diagnosis);
  assert.ok(report.sections.treatmentPlan);

  // CRITICAL SECURITY ASSERTIONS:
  assert.equal(report.sections.doctorNotes, undefined);
  assert.equal(report.sections.medicalHistory, undefined);
  assert.equal(report.sections.chiefComplaint, undefined);
  assert.equal(report.sections.findings, undefined);
  assert.equal(report.sections.labResults, undefined);
  assert.equal(report.sections.radiology, undefined);
  assert.equal(report.sections.followUp, undefined);

  // Raw response text check: doctorNotes string must NOT be present anywhere in payload
  const rawText = JSON.stringify(res.body);
  assert.ok(!rawText.includes('INTERNAL CONFIDENTIAL ANALYSIS'));
  assert.ok(!rawText.includes('Hypertension for 5 years'));
});

test('25. doctorNotes Safety: doctorNotes ONLY included when explicitly configured in sharedSections', async () => {
  // Explicitly add doctorNotes to sharedSections
  await client.patch(`/api/consultations/${reportConsultationId}/patient-report-config`, {
    token: doctorAToken,
    body: { sharedSections: ['patientInfo', 'doctorNotes'] },
  });

  const res = await client.get(`/api/patients/consultations/${reportConsultationId}/report`, {
    token: patientAlphaToken,
  });
  assert.equal(res.status, 200);
  const report = res.body.data.report;
  assert.ok(report.sections.doctorNotes);
  assert.equal(report.sections.doctorNotes.notes, 'INTERNAL CONFIDENTIAL ANALYSIS: Patient appears anxious');
});

test('26. Patient IDOR Protection: Patient cannot access another patient\'s report', async () => {
  const res = await client.get(`/api/patients/consultations/${reportConsultationId}/report`, {
    token: patientBravoToken,
  });
  assert.equal(res.status, 404);
});

test('27. Audit Log: UPDATE_PATIENT_REPORT_CONFIG event recorded', async () => {
  const { AuditLog } = await import('../src/models/AuditLog.js');
  const auditEntry = await AuditLog.findOne({
    action: 'UPDATE_PATIENT_REPORT_CONFIG',
    resourceId: reportConsultationId,
  });
  assert.ok(auditEntry);
  assert.equal(String(auditEntry.actorUserId), doctorAId);
  assert.equal(String(auditEntry.patientId), patientAlphaId);
});

test('28. Backward Compatibility: Default sharing policy when patientReportConfig is undefined', async () => {
  const unconfiguredVisitId = await checkInNewVisit(receptionistToken, patientAlphaId, doctorAId, 11, '15:00');
  const createRes = await client.post('/api/consultations', {
    token: doctorAToken,
    body: {
      visitId: unconfiguredVisitId,
      chiefComplaint: 'Unconfigured consultation test',
      history: 'Sensitive history',
      doctorNotes: 'Sensitive doctor note',
    },
  });
  const unconfiguredId = createRes.body.data.consultation._id;

  const res = await client.get(`/api/patients/consultations/${unconfiguredId}/report`, {
    token: patientAlphaToken,
  });
  assert.equal(res.status, 200);
  const report = res.body.data.report;
  assert.ok(report.sections.patientInfo);
  assert.ok(report.sections.visitInfo);
  assert.ok(report.sections.chiefComplaint);
  assert.equal(report.sections.doctorNotes, undefined);
  assert.equal(report.sections.medicalHistory, undefined);
});

test('29. i18n key parity across en.json, ru.json, and tg.json for patientReport', async () => {
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  const enRaw = await fs.readFile(path.join(process.cwd(), '../frontend/src/locales/en.json'), 'utf8');
  const ruRaw = await fs.readFile(path.join(process.cwd(), '../frontend/src/locales/ru.json'), 'utf8');
  const tgRaw = await fs.readFile(path.join(process.cwd(), '../frontend/src/locales/tg.json'), 'utf8');

  const en = JSON.parse(enRaw);
  const ru = JSON.parse(ruRaw);
  const tg = JSON.parse(tgRaw);

  assert.ok(en.patientReport, 'en.json has patientReport');
  assert.ok(ru.patientReport, 'ru.json has patientReport');
  assert.ok(tg.patientReport, 'tg.json has patientReport');

  const enKeys = Object.keys(en.patientReport).sort();
  const ruKeys = Object.keys(ru.patientReport).sort();
  const tgKeys = Object.keys(tg.patientReport).sort();

  assert.deepEqual(enKeys, ruKeys, 'ru.json keys match en.json');
  assert.deepEqual(enKeys, tgKeys, 'tg.json keys match en.json');

  // Verify new Step 4 required keys exist in all locales
  const step4Keys = [
    'viewReport',
    'consultationHistory',
    'noConsultations',
    'reportAvailable',
    'reportUnavailable',
    'visitDateAndStatus',
    'closeReport',
    'loadingReport',
    'failedToLoadReport',
    'noOptionalSections',
  ];
  for (const k of step4Keys) {
    assert.ok(en.patientReport[k], `en.json missing key ${k}`);
    assert.ok(ru.patientReport[k], `ru.json missing key ${k}`);
    assert.ok(tg.patientReport[k], `tg.json missing key ${k}`);
  }
});

test('30. Patient Clinical History Ownership & Data Privacy', async () => {
  // 1. Patient Alpha cannot access Patient Two's clinical history (returns 404)
  const idorRes = await client.get(`/api/patients/${patientTwoId}/clinical-history`, {
    token: patientAlphaToken,
  });
  assert.equal(idorRes.status, 404);

  // 2. Patient Alpha accessing own clinical history
  const selfRes = await client.get(`/api/patients/${patientAlphaId}/clinical-history`, {
    token: patientAlphaToken,
  });
  assert.equal(selfRes.status, 200);
  assert.ok(Array.isArray(selfRes.body.data.history));

  // 3. Clinical Privacy: Consultation objects in clinical history must NOT expose sensitive fields to patient
  for (const entry of selfRes.body.data.history) {
    for (const c of entry.consultations) {
      assert.equal(c.doctorNotes, undefined, 'doctorNotes must not be on raw consultation list');
      assert.equal(c.history, undefined, 'history must not be on raw consultation list');
      assert.equal(c.examination, undefined, 'examination must not be on raw consultation list');
      assert.equal(c.assessment, undefined, 'assessment must not be on raw consultation list');
    }
  }

  // 4. Empty history check for patient with no visits
  const emptyRes = await client.get(`/api/patients/${patientBravoId}/clinical-history`, {
    token: patientBravoToken,
  });
  assert.equal(emptyRes.status, 200);
  assert.deepEqual(emptyRes.body.data.history, []);
});

test('31. Prescription Privacy: Inventory and financial fields remain strictly hidden', async () => {
  const { Prescription } = await import('../src/models/Prescription.js');
  const mongoose = (await import('mongoose')).default;

  // Create a prescription linked to reportConsultationId with internal/inventory fields
  await Prescription.create({
    prescriptionNo: 'RX-TEST-0001',
    patientId: patientAlphaId,
    visitId: reportVisitId,
    consultationId: reportConsultationId,
    doctorId: doctorAId,
    prescribedAt: new Date(),
    items: [
      {
        medicineId: new mongoose.Types.ObjectId(),
        name: 'Amoxicillin',
        genericName: 'Amoxicillin Trihydrate',
        strength: '500mg',
        dosage: '1 capsule',
        frequency: 'TID',
        route: 'Oral',
        duration: '7 days',
        quantity: 21,
        unit: 'capsule',
        instructions: 'Take after meals',
        batchNumber: 'BATCH-SECRET-999',
        supplier: 'CONFIDENTIAL-PHARMA-CORP',
        purchaseCost: 12.5,
        costPrice: 10.0,
      },
    ],
    instructions: 'Complete full course',
    status: 'Finalized',
  });

  // Enable prescription in patient report config
  await client.patch(`/api/consultations/${reportConsultationId}/patient-report-config`, {
    token: doctorAToken,
    body: { sharedSections: ['patientInfo', 'prescription'] },
  });

  const res = await client.get(`/api/patients/consultations/${reportConsultationId}/report`, {
    token: patientAlphaToken,
  });
  assert.equal(res.status, 200);
  const report = res.body.data.report;
  assert.ok(report.sections.prescription);
  assert.equal(report.sections.prescription.items.length, 1);

  const item = report.sections.prescription.items[0];
  assert.equal(item.name, 'Amoxicillin');
  assert.equal(item.dosage, '1 capsule');

  // CRITICAL: Ensure inventory and cost fields are ABSENT
  assert.equal(item.batchNumber, undefined);
  assert.equal(item.supplier, undefined);
  assert.equal(item.purchaseCost, undefined);
  assert.equal(item.costPrice, undefined);

  const rawJson = JSON.stringify(res.body);
  assert.ok(!rawJson.includes('BATCH-SECRET-999'), 'Batch number must not leak in response');
  assert.ok(!rawJson.includes('CONFIDENTIAL-PHARMA-CORP'), 'Supplier must not leak in response');
});

test('32. Lab & Radiology Privacy: Internal notes and workflow metadata remain hidden', async () => {
  const { LabOrder } = await import('../src/models/LabOrder.js');
  const { RadiologyRequest } = await import('../src/models/RadiologyRequest.js');
  const { RadiologyReport } = await import('../src/models/RadiologyReport.js');

  const labOrder = await LabOrder.create({
    orderNo: 'LAB-ORD-TEST-1',
    patientId: patientAlphaId,
    visitId: reportVisitId,
    consultationId: reportConsultationId,
    doctorId: doctorAId,
    orderedAt: new Date(),
    status: 'Report Ready',
    tests: [
      {
        name: 'Complete Blood Count',
        code: 'CBC',
        resultValue: '14.2',
        unit: 'g/dL',
        referenceRange: '13.0 - 17.0',
        abnormalFlag: 'Normal',
        remarks: 'Sample normal',
        internalNotes: 'SECRET_LAB_REAGENT_BATCH_XYZ',
      },
    ],
    technicianNotes: 'INTERNAL_TECHNICIAN_COMMENT',
  });

  const radRequest = await RadiologyRequest.create({
    requestNo: 'RAD-REQ-TEST-1',
    patientId: patientAlphaId,
    visitId: reportVisitId,
    consultationId: reportConsultationId,
    doctorId: doctorAId,
    studyName: 'Chest X-Ray',
    modality: 'X-Ray',
    requestedAt: new Date(),
    status: 'Completed',
    internalWorkflowNotes: 'INTERNAL_MACHINE_CALIBRATION_LOG',
  });

  await RadiologyReport.create({
    radiologyRequestId: radRequest._id,
    patientId: patientAlphaId,
    visitId: reportVisitId,
    studyName: 'Chest X-Ray',
    radiologistId: doctorAId,
    reportedAt: new Date(),
    findings: 'Lungs clear bilaterally',
    impression: 'Normal study',
    remarks: 'SECRET_INTERNAL_RADIOLOGY_ANALYSIS',
  });

  // Enable lab and radiology in patient report config
  await client.patch(`/api/consultations/${reportConsultationId}/patient-report-config`, {
    token: doctorAToken,
    body: { sharedSections: ['labResults', 'radiology'] },
  });

  const res = await client.get(`/api/patients/consultations/${reportConsultationId}/report`, {
    token: patientAlphaToken,
  });
  assert.equal(res.status, 200);

  const rawJson = JSON.stringify(res.body);
  assert.ok(!rawJson.includes('SECRET_LAB_REAGENT_BATCH_XYZ'), 'Internal lab note leaked');
  assert.ok(!rawJson.includes('INTERNAL_TECHNICIAN_COMMENT'), 'Technician note leaked');
  assert.ok(!rawJson.includes('INTERNAL_MACHINE_CALIBRATION_LOG'), 'Rad workflow notes leaked');
  assert.ok(!rawJson.includes('SECRET_INTERNAL_RADIOLOGY_ANALYSIS'), 'Private doctor notes leaked');
});

test('33. IDOR and Manipulation: Changing consultation IDs does not bypass ownership checks', async () => {
  // Non-existent consultation ID returns 404
  const randomId = '507f1f77bcf86cd799439011';
  const notFoundRes = await client.get(`/api/patients/consultations/${randomId}/report`, {
    token: patientAlphaToken,
  });
  assert.equal(notFoundRes.status, 404);

  // Changing ID to consultation belonging to Patient One (not owned by Patient Alpha)
  const idorRes = await client.get(`/api/patients/consultations/${consultationOneId}/report`, {
    token: patientAlphaToken,
  });
  assert.equal(idorRes.status, 404);
});

test('34. Print CSS and Native Print Architecture Verification', async () => {
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  const css = await fs.readFile(path.join(process.cwd(), '../frontend/src/index.css'), 'utf8');

  // Verify A4 portrait print setup
  assert.ok(css.includes('size: A4 portrait'), 'Print CSS must specify size: A4 portrait');
  assert.ok(css.includes('aside'), 'Print CSS must hide aside');
  assert.ok(css.includes('header'), 'Print CSS must hide header');
  assert.ok(css.includes('nav'), 'Print CSS must hide nav');
  assert.ok(css.includes('button'), 'Print CSS must hide buttons');
  assert.ok(css.includes('.no-print'), 'Print CSS must hide .no-print elements');
  assert.ok(css.includes('[role="dialog"]'), 'Print CSS must hide dialogs');
  assert.ok(css.includes('.printable-patient-report'), 'Print CSS must style .printable-patient-report');
});


