import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestDb, stopTestDb } from './helpers/testServer.js';
import { createClient } from './helpers/httpClient.js';

let app;
let server;
let client;
let connectDB;
let seedAdmin;
let RadiologyRequest;
let RadiologyReport;
let File;
let baseUrl;

const ADMIN_EMAIL = 'admin@shafran.test';
const ADMIN_PASSWORD = 'SuperSecretAdminPass1!';

let adminToken;
let receptionistToken;
let workerToken;
let pharmacistToken;
let doctorAToken;
let doctorAId;
let radTechToken;
let patientOneId;
let patientTwoId;
let patientAlphaToken;
let patientAlphaId;
let patientBravoToken;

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

// --- Dummy file fixtures (signature-valid, content is meaningless) --------

const PDF_BUFFER = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(200, 0x41)]);
const JPEG_BUFFER = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 0x41)]);
const PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);
const TEXT_BUFFER = Buffer.from('this is just plain text, not a real document');

before(async () => {
  await startTestDb();

  process.env.ADMIN_EMAIL = ADMIN_EMAIL;
  process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
  process.env.ADMIN_NAME = 'Test Admin';
  process.env.MAX_RADIOLOGY_FILE_SIZE_MB = '1';

  ({ default: app } = await import('../src/app.js'));
  ({ connectDB } = await import('../src/config/db.js'));
  ({ seedAdmin } = await import('../src/seed/seedAdmin.js'));
  ({ RadiologyRequest } = await import('../src/models/RadiologyRequest.js'));
  ({ RadiologyReport } = await import('../src/models/RadiologyReport.js'));
  ({ File } = await import('../src/models/File.js'));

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

  receptionistToken = (await makeStaff('receptionist', 'reception@shafran.test', 'ReceptionTempPass1!')).token;
  workerToken = (await makeStaff('worker', 'worker@shafran.test', 'WorkerTempPass1!')).token;
  pharmacistToken = (await makeStaff('pharmacist', 'pharmacist@shafran.test', 'PharmacistTempPass1!')).token;

  const doctorA = await makeStaff('doctor', 'doctor.a@shafran.test', 'DoctorATempPass1!');
  doctorAToken = doctorA.token;
  doctorAId = doctorA.id;

  radTechToken = (await makeStaff('radiology', 'rad.tech@shafran.test', 'RadTechTempPass1!')).token;

  const patientOneRes = await client.post('/api/patients', {
    token: adminToken,
    body: { name: 'Patient One', gender: 'Male', phone: '+992705000001' },
  });
  patientOneId = patientOneRes.body.data.patient._id;

  const patientTwoRes = await client.post('/api/patients', {
    token: adminToken,
    body: { name: 'Patient Two', gender: 'Female', phone: '+992705000002' },
  });
  patientTwoId = patientTwoRes.body.data.patient._id;

  const regAlpha = await client.post('/api/auth/register-patient', {
    body: {
      patientForm: { name: 'Portal Alpha', gender: 'Male', phone: '+992705100001', email: 'rad.alpha@example.test' },
      accountForm: { password: 'PortalAlphaPass1!' },
    },
    withCookie: false,
  });
  patientAlphaId = regAlpha.body.data.patient._id;
  const loginAlpha = await client.post('/api/auth/login', {
    body: { identifier: 'rad.alpha@example.test', password: 'PortalAlphaPass1!' },
    withCookie: false,
  });
  patientAlphaToken = loginAlpha.body.data.accessToken;

  const regBravo = await client.post('/api/auth/register-patient', {
    body: {
      patientForm: { name: 'Portal Bravo', gender: 'Female', phone: '+992705100002', email: 'rad.bravo@example.test' },
      accountForm: { password: 'PortalBravoPass1!' },
    },
    withCookie: false,
  });
  const loginBravo = await client.post('/api/auth/login', {
    body: { identifier: 'rad.bravo@example.test', password: 'PortalBravoPass1!' },
    withCookie: false,
  });
  patientBravoToken = loginBravo.body.data.accessToken;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await stopTestDb();
});

// ---------------------------------------------------------------------------
// 31-36. Foundation from Steps 1-6 still works
// ---------------------------------------------------------------------------

test('31. Step 1 health endpoint still works', async () => {
  assert.equal((await client.get('/api/health')).status, 200);
});
test('32. Step 2 authentication still works', async () => {
  assert.equal((await client.get('/api/auth/me', { token: adminToken })).status, 200);
});
test('33. Step 3 patient APIs still work', async () => {
  assert.equal((await client.get(`/api/patients/${patientOneId}`, { token: adminToken })).status, 200);
});
test('34. Step 4 appointment/visit APIs still work', async () => {
  assert.equal((await client.get('/api/appointments', { token: receptionistToken })).status, 200);
});
test('35. Step 5 consultation APIs still work', async () => {
  assert.equal((await client.get('/api/consultations', { token: doctorAToken })).status, 200);
});
test('36. Step 6 laboratory APIs still work', async () => {
  assert.equal((await client.get('/api/lab/orders', { token: doctorAToken })).status, 200);
});

// ---------------------------------------------------------------------------
// 1-5. Creation, relationship validation, authorization
// ---------------------------------------------------------------------------

let visitOneId;
let requestOneId;

test('1. Authorized doctor can create radiology request', async () => {
  visitOneId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 1, '10:00');
  const res = await client.post('/api/radiology/requests', {
    token: doctorAToken,
    body: { visitId: visitOneId, modality: 'X-Ray', studyName: 'Chest X-Ray', priority: 'Routine' },
  });
  assert.equal(res.status, 201);
  assert.match(res.body.data.request.requestNo, /^RAD-\d{6}$/);
  assert.equal(res.body.data.request.status, 'Requested');
  assert.equal(res.body.data.request.doctorId, doctorAId);
  requestOneId = res.body.data.request._id;
});

test('2. Unauthorized user cannot create request', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 2, '09:00');
  const res = await client.post('/api/radiology/requests', {
    token: workerToken,
    body: { visitId, modality: 'X-Ray', studyName: 'Chest X-Ray' },
  });
  assert.equal(res.status, 403);
});

test('3. Invalid patient/visit relationship fails (nonexistent visit)', async () => {
  const res = await client.post('/api/radiology/requests', {
    token: doctorAToken,
    body: { visitId: '000000000000000000000000', modality: 'X-Ray', studyName: 'Chest X-Ray' },
  });
  assert.equal(res.status, 404);
});

test('4. Consultation/visit mismatch fails', async () => {
  const otherVisitId = await checkInNewVisit(receptionistToken, patientTwoId, doctorAId, 3, '10:00');
  const consultRes = await client.post('/api/consultations', {
    token: doctorAToken,
    body: { visitId: otherVisitId, chiefComplaint: 'Unrelated consultation' },
  });
  const foreignConsultationId = consultRes.body.data.consultation._id;

  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 4, '10:00');
  const res = await client.post('/api/radiology/requests', {
    token: doctorAToken,
    body: { visitId, consultationId: foreignConsultationId, modality: 'X-Ray', studyName: 'Chest X-Ray' },
  });
  assert.equal(res.status, 400);
});

test('5. Patient cannot create a radiology request', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientAlphaId, doctorAId, 2, '10:00');
  const res = await client.post('/api/radiology/requests', {
    token: patientAlphaToken,
    body: { visitId, modality: 'X-Ray', studyName: 'Chest X-Ray' },
  });
  assert.equal(res.status, 403);
});

// ---------------------------------------------------------------------------
// 6-12. Workflow
// ---------------------------------------------------------------------------

test('6. Radiology staff can view authorized requests', async () => {
  const res = await client.get('/api/radiology/requests', { token: radTechToken });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.items.length > 0);
});

test('7. Scheduling works', async () => {
  const res = await client.patch(`/api/radiology/requests/${requestOneId}/schedule`, {
    token: radTechToken,
    body: { scheduledAt: new Date(Date.now() + 86_400_000).toISOString() },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.request.status, 'Scheduled');
  assert.ok(res.body.data.request.scheduledAt);
});

test('8. Imaging completion works', async () => {
  const res = await client.patch(`/api/radiology/requests/${requestOneId}/complete-imaging`, {
    token: radTechToken,
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.request.status, 'Imaging Complete');
  assert.ok(res.body.data.request.imagingCompletedAt);
});

test('9. Report entry works', async () => {
  // radiology.edit (report entry) is held by the `radiology` role, not
  // `doctor` — matches AUTHORIZATION-MATRIX.md exactly (mirrors Lab's
  // lab.edit gating result entry to the `lab` role, not the doctor).
  const res = await client.patch(`/api/radiology/requests/${requestOneId}/report`, {
    token: radTechToken,
    body: { findings: 'No acute abnormality', impression: 'Normal study' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.request.status, 'Report Entered');
  assert.equal(res.body.data.report.status, 'Draft');
});

test('11. Invalid status transition fails', async () => {
  // Report Entered -> Verified directly (skipping File Uploaded) is not legal.
  const res = await client.patch(`/api/radiology/requests/${requestOneId}/verify`, { token: radTechToken });
  assert.equal(res.status, 409);
});

// file upload tests (13-19) happen here, before verification (10)

test('13. Supported PDF upload works', async () => {
  const res = await client.postFile(`/api/radiology/requests/${requestOneId}/files`, {
    token: radTechToken,
    filename: 'chest-report.pdf',
    mimeType: 'application/pdf',
    buffer: PDF_BUFFER,
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.file.mimeType, 'application/pdf');
});

test('14a. Supported JPEG upload works', async () => {
  const res = await client.postFile(`/api/radiology/requests/${requestOneId}/files`, {
    token: radTechToken,
    filename: 'chest-xray.jpg',
    mimeType: 'image/jpeg',
    buffer: JPEG_BUFFER,
  });
  assert.equal(res.status, 201);
});

test('14b. Supported PNG upload works', async () => {
  const res = await client.postFile(`/api/radiology/requests/${requestOneId}/files`, {
    token: radTechToken,
    filename: 'chest-xray.png',
    mimeType: 'image/png',
    buffer: PNG_BUFFER,
  });
  assert.equal(res.status, 201);

  const request = await RadiologyRequest.findById(requestOneId);
  assert.equal(request.status, 'File Uploaded');
});

test('15. Unsupported file type is rejected', async () => {
  const res = await client.postFile(`/api/radiology/requests/${requestOneId}/files`, {
    token: radTechToken,
    filename: 'notes.txt',
    mimeType: 'text/plain',
    buffer: TEXT_BUFFER,
  });
  assert.equal(res.status, 415);
});

test('15b. Content that does not match its declared type is rejected', async () => {
  // Declares PDF but the bytes are plain text - signature check must catch this.
  const res = await client.postFile(`/api/radiology/requests/${requestOneId}/files`, {
    token: radTechToken,
    filename: 'fake.pdf',
    mimeType: 'application/pdf',
    buffer: TEXT_BUFFER,
  });
  assert.equal(res.status, 415);
});

test('16. Oversized file is rejected', async () => {
  const oversized = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(2 * 1024 * 1024, 0x41)]);
  const res = await client.postFile(`/api/radiology/requests/${requestOneId}/files`, {
    token: radTechToken,
    filename: 'huge.pdf',
    mimeType: 'application/pdf',
    buffer: oversized,
  });
  assert.equal(res.status, 413);
});

test('17. Unsafe filename is sanitized, and never used as the storage path', async () => {
  const res = await client.postFile(`/api/radiology/requests/${requestOneId}/files`, {
    token: radTechToken,
    filename: '../../etc/passwd.pdf',
    mimeType: 'application/pdf',
    buffer: PDF_BUFFER,
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.file.name.includes('..'), false);
  assert.equal(res.body.data.file.name.includes('/'), false);

  const fileDoc = await File.findById(res.body.data.file._id);
  assert.equal(fileDoc.storagePath.includes('..'), false);
  assert.match(fileDoc.storagePath, /^patients\/[0-9a-f]{24}\/radiologyReport\//);
});

test('25. Storage path is server-generated and cannot be manipulated', async () => {
  const res = await client.postFile(`/api/radiology/requests/${requestOneId}/files`, {
    token: radTechToken,
    filename: 'attempt.pdf',
    mimeType: 'application/pdf',
    buffer: PDF_BUFFER,
  });
  const fileDoc = await File.findById(res.body.data.file._id);
  // Path is namespaced by patientId/relatedType/fileId — never patient
  // name, never anything the client supplied directly as a path.
  assert.match(fileDoc.storagePath, new RegExp(`^patients/${patientOneId}/radiologyReport/`));
});

test('29. File ownership cannot be manipulated - always inherited from the request', async () => {
  const res = await client.postFile(`/api/radiology/requests/${requestOneId}/files`, {
    token: radTechToken,
    filename: 'ownership-check.pdf',
    mimeType: 'application/pdf',
    buffer: PDF_BUFFER,
  });
  const fileDoc = await File.findById(res.body.data.file._id);
  assert.equal(String(fileDoc.patientId), patientOneId);
});

test('10. Verification works', async () => {
  const res = await client.patch(`/api/radiology/requests/${requestOneId}/verify`, { token: radTechToken });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.request.status, 'Completed');
  assert.equal(res.body.data.report.status, 'Verified');
  assert.ok(res.body.data.report.verifiedAt);

  const meRes = await client.get('/api/auth/me', { token: radTechToken });
  assert.equal(res.body.data.report.verifiedBy, meRes.body.data.user._id);
});

test('12. Verified report cannot be silently modified', async () => {
  const res = await client.patch(`/api/radiology/requests/${requestOneId}/report`, {
    token: radTechToken,
    body: { findings: 'Trying to silently rewrite history' },
  });
  assert.equal(res.status, 409);

  const report = await RadiologyReport.findOne({ radiologyRequestId: requestOneId });
  assert.notEqual(report.findings, 'Trying to silently rewrite history');
});

// ---------------------------------------------------------------------------
// 18-20, 26-27. File access security
// ---------------------------------------------------------------------------

let firstFileId;

test('setup: capture a file id from the verified request', async () => {
  const request = await RadiologyRequest.findById(requestOneId);
  const report = await RadiologyReport.findById(request.reportId);
  firstFileId = String(report.fileIds[0]);
});

test('18. File is stored privately (signed URL, not a public/permanent link)', async () => {
  const res = await client.get(`/api/radiology/files/${firstFileId}`, { token: doctorAToken });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.url);
  assert.ok(res.body.data.expiresAt);
  // The test environment's storage driver never returns a real public URL.
  assert.ok(!res.body.data.url.startsWith('https://storage.googleapis.com'));
});

test('19. Firebase credentials are never exposed in any API response', async () => {
  const res = await client.get(`/api/radiology/files/${firstFileId}`, { token: doctorAToken });
  const text = JSON.stringify(res.body);
  assert.ok(!text.includes('private_key'));
  assert.ok(!text.includes('FIREBASE_'));
  assert.ok(!text.includes('client_email'));
});

test('20. Unauthorized user cannot access file', async () => {
  const res = await client.get(`/api/radiology/files/${firstFileId}`, { token: pharmacistToken });
  assert.equal(res.status, 403);
});

test('26. Path traversal / malformed file id is rejected', async () => {
  const res = await client.get('/api/radiology/files/..%2F..%2Fetc%2Fpasswd', { token: doctorAToken });
  assert.equal(res.status, 400);
});

// ---------------------------------------------------------------------------
// 21-24. Patient / doctor report access
// ---------------------------------------------------------------------------

let alphaRequestId;

test('setup: report-ready radiology request for a self-registered patient', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientAlphaId, doctorAId, 5, '10:00');
  const create = await client.post('/api/radiology/requests', {
    token: doctorAToken,
    body: { visitId, modality: 'CT', studyName: 'CT Brain' },
  });
  alphaRequestId = create.body.data.request._id;

  await client.patch(`/api/radiology/requests/${alphaRequestId}/schedule`, {
    token: radTechToken,
    body: { scheduledAt: new Date(Date.now() + 86_400_000).toISOString() },
  });
  await client.patch(`/api/radiology/requests/${alphaRequestId}/complete-imaging`, { token: radTechToken });
  await client.patch(`/api/radiology/requests/${alphaRequestId}/report`, {
    token: radTechToken,
    body: { findings: 'Unremarkable', impression: 'Normal' },
  });
});

test('23. Patient cannot access an unverified (Report Entered) report', async () => {
  const res = await client.get(`/api/radiology/requests/${alphaRequestId}`, { token: patientAlphaToken });
  assert.equal(res.status, 404);
});

test('21. Patient can access own authorized (Completed) report', async () => {
  await client.postFile(`/api/radiology/requests/${alphaRequestId}/files`, {
    token: radTechToken,
    filename: 'ct-brain.png',
    mimeType: 'image/png',
    buffer: PNG_BUFFER,
  });
  const verify = await client.patch(`/api/radiology/requests/${alphaRequestId}/verify`, { token: radTechToken });
  assert.equal(verify.status, 200);

  const res = await client.get(`/api/radiology/requests/${alphaRequestId}`, { token: patientAlphaToken });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.request.status, 'Completed');
  assert.ok(res.body.data.report);
});

test('22. Patient cannot access another patient report', async () => {
  const res = await client.get(`/api/radiology/requests/${alphaRequestId}`, { token: patientBravoToken });
  assert.equal(res.status, 404);
});

test('24. Doctor can access authorized completed report', async () => {
  const res = await client.get(`/api/radiology/requests/${alphaRequestId}`, { token: doctorAToken });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.report);
});

test('24b. Issue 3: a doctor who did not order it cannot view another patient\'s radiology report or its file (IDOR guard)', async () => {
  const createRes = await client.post('/api/users', {
    token: adminToken,
    body: { name: 'doctor User C', email: 'doctor.c.rad@shafran.test', role: 'doctor', tempPassword: 'DoctorCRadTempPass1!' },
  });
  assert.equal(createRes.status, 201);
  const loginRes = await client.post('/api/auth/login', {
    body: { identifier: 'doctor.c.rad@shafran.test', password: 'DoctorCRadTempPass1!' },
    withCookie: false,
  });
  const doctorCToken = loginRes.body.data.accessToken;

  const res = await client.get(`/api/radiology/requests/${alphaRequestId}`, { token: doctorCToken });
  assert.equal(res.status, 404);

  const listRes = await client.get('/api/radiology/requests', { token: doctorCToken });
  assert.equal(listRes.status, 200);
  assert.ok(!listRes.body.data.items.some((r) => r._id === alphaRequestId));

  // The signed-URL/file-access endpoint enforces the same ownership check
  // independently — a doctor with no relationship to this request must be
  // rejected there too, not just on the request/report endpoint.
  const authorized = await client.get(`/api/radiology/requests/${alphaRequestId}`, { token: doctorAToken });
  const fileId = authorized.body.data.report.fileIds[0];
  const fileRes = await client.get(`/api/radiology/files/${fileId}`, { token: doctorCToken });
  assert.equal(fileRes.status, 404);
});

// ---------------------------------------------------------------------------
// 27-28. Injection / mass assignment
// ---------------------------------------------------------------------------

test('27. NoSQL injection attempts fail', async () => {
  const res = await client.post('/api/radiology/requests', {
    token: doctorAToken,
    body: { visitId: { $gt: '' }, modality: 'X-Ray', studyName: 'CBC' },
  });
  assert.equal(res.status, 400);

  const queryRes = await client.get('/api/radiology/requests?status[$ne]=null', { token: doctorAToken });
  assert.equal(queryRes.status, 400);
});

test('28. Mass assignment attempts fail', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 6, '10:00');
  const res = await client.post('/api/radiology/requests', {
    token: doctorAToken,
    body: {
      visitId,
      modality: 'X-Ray',
      studyName: 'Chest X-Ray',
      requestNo: 'RAD-000001',
      status: 'Completed',
      doctorReviewedBy: '000000000000000000000000',
      createdBy: '000000000000000000000000',
    },
  });
  assert.equal(res.status, 201);
  assert.notEqual(res.body.data.request.requestNo, 'RAD-000001');
  assert.equal(res.body.data.request.status, 'Requested');
  assert.equal(res.body.data.request.doctorReviewedBy, undefined);
});

// ---------------------------------------------------------------------------
// Extras: correction/amendment foundation, doctor review
// ---------------------------------------------------------------------------

test('extra: doctor review is recorded separately from verification', async () => {
  const res = await client.patch(`/api/radiology/requests/${requestOneId}/review`, { token: doctorAToken });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.request.doctorReviewedAt);
  assert.equal(res.body.data.request.doctorReviewedBy, doctorAId);
  // Verification fields are untouched by review.
  assert.notEqual(res.body.data.request.doctorReviewedBy, res.body.data.request.verifiedBy);
});

test('extra: radiology tech cannot review (doctor-only action)', async () => {
  const res = await client.patch(`/api/radiology/requests/${alphaRequestId}/review`, { token: radTechToken });
  assert.equal(res.status, 403);
});

test('extra: correction preserves the pre-correction value', async () => {
  const before = await RadiologyReport.findOne({ radiologyRequestId: requestOneId });
  const originalImpression = before.impression;

  const res = await client.patch(`/api/radiology/requests/${requestOneId}/correct`, {
    token: radTechToken,
    body: { reason: 'Radiologist amended impression after peer review', changes: { impression: 'Revised: mild finding noted' } },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.report.impression, 'Revised: mild finding noted');
  assert.equal(res.body.data.report.corrections.length, 1);
  assert.equal(res.body.data.report.corrections[0].previousValues.impression, originalImpression);
});

// ---------------------------------------------------------------------------
// 30-35. Upload -> verify consistency (status/fileIds drift regression tests)
// ---------------------------------------------------------------------------

let consistencyRequestId;
let consistencyReportId;

test('setup: fresh request for upload/verify consistency tests', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 6, '11:00');
  const create = await client.post('/api/radiology/requests', {
    token: doctorAToken,
    body: { visitId, modality: 'X-Ray', studyName: 'Chest X-Ray (consistency test)' },
  });
  consistencyRequestId = create.body.data.request._id;

  await client.patch(`/api/radiology/requests/${consistencyRequestId}/schedule`, {
    token: radTechToken,
    body: { scheduledAt: new Date(Date.now() + 86_400_000).toISOString() },
  });
  await client.patch(`/api/radiology/requests/${consistencyRequestId}/complete-imaging`, { token: radTechToken });
  const reportRes = await client.patch(`/api/radiology/requests/${consistencyRequestId}/report`, {
    token: radTechToken,
    body: { findings: 'Consistency test findings', impression: 'Consistency test impression' },
  });
  consistencyReportId = reportRes.body.data.report._id;
});

test('30. A. Successful upload creates the File record, updates RadiologyReport.fileIds, and advances RadiologyRequest.status', async () => {
  const res = await client.postFile(`/api/radiology/requests/${consistencyRequestId}/files`, {
    token: radTechToken,
    filename: 'consistency-1.pdf',
    mimeType: 'application/pdf',
    buffer: PDF_BUFFER,
  });
  assert.equal(res.status, 201);

  const fileDoc = await File.findById(res.body.data.file._id);
  assert.ok(fileDoc);
  assert.equal(fileDoc.status, 'Active');

  const report = await RadiologyReport.findById(consistencyReportId);
  assert.equal(report.fileIds.length, 1);
  assert.equal(String(report.fileIds[0]), String(fileDoc._id));

  const request = await RadiologyRequest.findById(consistencyRequestId);
  assert.equal(request.status, 'File Uploaded');
});

test('31. C. No duplicate fileIds when uploading a second distinct file', async () => {
  const res = await client.postFile(`/api/radiology/requests/${consistencyRequestId}/files`, {
    token: radTechToken,
    filename: 'consistency-2.jpg',
    mimeType: 'image/jpeg',
    buffer: JPEG_BUFFER,
  });
  assert.equal(res.status, 201);

  const report = await RadiologyReport.findById(consistencyReportId);
  assert.equal(report.fileIds.length, 2);
  const uniqueIds = new Set(report.fileIds.map(String));
  assert.equal(uniqueIds.size, 2);

  const request = await RadiologyRequest.findById(consistencyRequestId);
  assert.equal(request.status, 'File Uploaded');
});

test('32. C. A rejected upload creates no File record and does not change fileIds or status', async () => {
  const before = await RadiologyReport.findById(consistencyReportId);
  const beforeCount = before.fileIds.length;
  const fileCountBefore = await File.countDocuments({ relatedType: 'radiologyReport', relatedId: consistencyReportId });

  const res = await client.postFile(`/api/radiology/requests/${consistencyRequestId}/files`, {
    token: radTechToken,
    filename: 'notes.txt',
    mimeType: 'text/plain',
    buffer: TEXT_BUFFER,
  });
  assert.equal(res.status, 415);

  const after = await RadiologyReport.findById(consistencyReportId);
  assert.equal(after.fileIds.length, beforeCount);
  const fileCountAfter = await File.countDocuments({ relatedType: 'radiologyReport', relatedId: consistencyReportId });
  assert.equal(fileCountAfter, fileCountBefore);

  const request = await RadiologyRequest.findById(consistencyRequestId);
  assert.equal(request.status, 'File Uploaded');
});

test('33. B. A stale request.status with real, valid persisted files does not incorrectly block verification (self-heals)', async () => {
  // Reproduces the diagnosed drift directly: force the request back to
  // 'Report Entered' even though its report already has 2 valid files
  // attached — exactly what a failed post-upload status-sync write would
  // have left behind before this fix.
  await RadiologyRequest.updateOne({ _id: consistencyRequestId }, { $set: { status: 'Report Entered' } });

  const stale = await RadiologyRequest.findById(consistencyRequestId);
  assert.equal(stale.status, 'Report Entered');
  const report = await RadiologyReport.findById(consistencyReportId);
  assert.equal(report.fileIds.length, 2);

  const res = await client.patch(`/api/radiology/requests/${consistencyRequestId}/verify`, { token: radTechToken });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.request.status, 'Completed');
  assert.equal(res.body.data.report.status, 'Verified');

  const healed = await RadiologyRequest.findById(consistencyRequestId);
  assert.equal(healed.status, 'Completed');
});

test('34. Verification is still rejected when fileIds only reference deleted/invalid files', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 7, '12:00');
  const create = await client.post('/api/radiology/requests', {
    token: doctorAToken,
    body: { visitId, modality: 'X-Ray', studyName: 'Invalid-file consistency test' },
  });
  const reqId = create.body.data.request._id;
  await client.patch(`/api/radiology/requests/${reqId}/schedule`, {
    token: radTechToken,
    body: { scheduledAt: new Date(Date.now() + 86_400_000).toISOString() },
  });
  await client.patch(`/api/radiology/requests/${reqId}/complete-imaging`, { token: radTechToken });
  await client.patch(`/api/radiology/requests/${reqId}/report`, {
    token: radTechToken,
    body: { findings: 'x', impression: 'y' },
  });

  const upload = await client.postFile(`/api/radiology/requests/${reqId}/files`, {
    token: radTechToken,
    filename: 'to-be-deleted.pdf',
    mimeType: 'application/pdf',
    buffer: PDF_BUFFER,
  });
  assert.equal(upload.status, 201);

  // Soft-delete the file without touching fileIds — reproduces "fileIds
  // contains invalid/deleted file references" even while status legitimately
  // reads 'File Uploaded'.
  await File.updateOne({ _id: upload.body.data.file._id }, { $set: { status: 'Deleted' } });

  const res = await client.patch(`/api/radiology/requests/${reqId}/verify`, { token: radTechToken });
  assert.equal(res.status, 409);

  const request = await RadiologyRequest.findById(reqId);
  assert.notEqual(request.status, 'Completed');
});

test('35. D. Existing uploaded files from earlier in the suite remain accessible after the consistency fix', async () => {
  const res = await client.get(`/api/radiology/files/${firstFileId}`, { token: doctorAToken });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.url);
});
