import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestDb, stopTestDb } from './helpers/testServer.js';
import { createClient } from './helpers/httpClient.js';

let app;
let server;
let client;
let connectDB;
let seedAdmin;
let baseUrl;

const ADMIN_EMAIL = 'admin@shafran.test';
const ADMIN_PASSWORD = 'SuperSecretAdminPass1!';

let adminToken;
let doctorAToken;
let doctorAId;
let doctorBToken;
let nurseToken;
let receptionistToken;
let patientOneId;
let patientTwoId;
let patientAlphaToken;
let patientAlphaId;
let patientBravoToken;

let wardId;
let roomId;
let bedAId;
let bedBId;

before(async () => {
  await startTestDb();

  process.env.ADMIN_EMAIL = ADMIN_EMAIL;
  process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
  process.env.ADMIN_NAME = 'Test Admin';

  ({ default: app } = await import('../src/app.js'));
  ({ connectDB } = await import('../src/config/db.js'));
  ({ seedAdmin } = await import('../src/seed/seedAdmin.js'));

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

  const doctorA = await makeStaff('doctor', 'doctor.a@shafran.test', 'DoctorATempPass1!');
  doctorAToken = doctorA.token;
  doctorAId = doctorA.id;

  const doctorB = await makeStaff('doctor', 'doctor.b@shafran.test', 'DoctorBTempPass1!');
  doctorBToken = doctorB.token;

  const nurse = await makeStaff('nursing', 'nurse@shafran.test', 'NurseTempPass1!');
  nurseToken = nurse.token;

  const receptionist = await makeStaff('receptionist', 'reception@shafran.test', 'ReceptionTempPass1!');
  receptionistToken = receptionist.token;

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
      patientForm: { name: 'Portal Alpha', gender: 'Male', phone: '+992705100001', email: 'ipd.alpha@example.test' },
      accountForm: { password: 'PortalAlphaPass1!' },
    },
    withCookie: false,
  });
  patientAlphaId = regAlpha.body.data.patient._id;
  const loginAlpha = await client.post('/api/auth/login', {
    body: { identifier: 'ipd.alpha@example.test', password: 'PortalAlphaPass1!' },
    withCookie: false,
  });
  patientAlphaToken = loginAlpha.body.data.accessToken;

  const regBravo = await client.post('/api/auth/register-patient', {
    body: {
      patientForm: { name: 'Portal Bravo', gender: 'Female', phone: '+992705100002', email: 'ipd.bravo@example.test' },
      accountForm: { password: 'PortalBravoPass1!' },
    },
    withCookie: false,
  });
  const loginBravo = await client.post('/api/auth/login', {
    body: { identifier: 'ipd.bravo@example.test', password: 'PortalBravoPass1!' },
    withCookie: false,
  });
  patientBravoToken = loginBravo.body.data.accessToken;

  // Ward/room/bed catalog for the test suite.
  const wardRes = await client.post('/api/ipd/wards', {
    token: adminToken,
    body: { name: 'Test Ward', wardType: 'General', departmentCode: 'GEN' },
  });
  assert.equal(wardRes.status, 201);
  wardId = wardRes.body.data.ward._id;

  const roomRes = await client.post('/api/ipd/rooms', {
    token: adminToken,
    body: { wardId, roomNumber: 'T-101' },
  });
  assert.equal(roomRes.status, 201);
  roomId = roomRes.body.data.room._id;

  const bedARes = await client.post('/api/ipd/beds', {
    token: adminToken,
    body: { wardId, roomId, bedNumber: 'T-A' },
  });
  assert.equal(bedARes.status, 201);
  bedAId = bedARes.body.data.bed._id;

  const bedBRes = await client.post('/api/ipd/beds', {
    token: adminToken,
    body: { wardId, roomId, bedNumber: 'T-B' },
  });
  assert.equal(bedBRes.status, 201);
  bedBId = bedBRes.body.data.bed._id;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await stopTestDb();
});

// ---------------------------------------------------------------------------
// Ward/Room/Bed catalog authorization
// ---------------------------------------------------------------------------

test('Receptionist without ipd.manage cannot create a ward', async () => {
  const res = await client.post('/api/ipd/wards', { token: receptionistToken, body: { name: 'Denied Ward' } });
  assert.equal(res.status, 403);
});

test('Nursing role (has ipd.view) can list wards, patient (no ipd.view) cannot', async () => {
  const nurseList = await client.get('/api/ipd/wards', { token: nurseToken });
  assert.equal(nurseList.status, 200);

  const patientList = await client.get('/api/ipd/wards', { token: patientAlphaToken });
  assert.equal(patientList.status, 403);
});

test('Creating a room against a non-existent ward fails with 400', async () => {
  const res = await client.post('/api/ipd/rooms', {
    token: adminToken,
    body: { wardId: '507f1f77bcf86cd799439011', roomNumber: 'X-1' },
  });
  assert.equal(res.status, 400);
});

// ---------------------------------------------------------------------------
// Admission lifecycle
// ---------------------------------------------------------------------------

let admissionId;

test('Nursing (has ipd.admit) can create an admission for a patient, which opens an IPD visit', async () => {
  const res = await client.post('/api/ipd/admissions', {
    token: nurseToken,
    body: { patientId: patientOneId, admittingDoctorId: doctorAId, reason: 'Fever and dehydration' },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.admission.status, 'Requested');
  assert.ok(res.body.data.admission.visitId);
  admissionId = res.body.data.admission._id;
});

test('Admission creation rejects a non-existent patient', async () => {
  const res = await client.post('/api/ipd/admissions', {
    token: nurseToken,
    body: { patientId: '507f1f77bcf86cd799439011', admittingDoctorId: doctorAId, reason: 'Invalid patient' },
  });
  assert.equal(res.status, 400);
});

test('Admission creation rejects a non-existent/non-doctor admittingDoctorId', async () => {
  const res = await client.post('/api/ipd/admissions', {
    token: nurseToken,
    body: { patientId: patientOneId, admittingDoctorId: patientOneId, reason: 'Doctor id is actually a patient' },
  });
  assert.equal(res.status, 400);
});

test('Doctor (no ipd.admit) cannot create an admission', async () => {
  const res = await client.post('/api/ipd/admissions', {
    token: doctorAToken,
    body: { patientId: patientOneId, reason: 'Should be denied' },
  });
  assert.equal(res.status, 403);
});

test('Receptionist without ipd.admit cannot create an admission', async () => {
  const res = await client.post('/api/ipd/admissions', {
    token: receptionistToken,
    body: { patientId: patientOneId, admittingDoctorId: doctorAId, reason: 'Should be denied' },
  });
  assert.equal(res.status, 403);
});

test('Doctor B cannot view Doctor A\'s admission (IDOR -> 404)', async () => {
  const res = await client.get(`/api/ipd/admissions/${admissionId}`, { token: doctorBToken });
  assert.equal(res.status, 404);
});

test('Patient role has no ipd.* permissions by default — blocked at the route gate (403)', async () => {
  // Per AUTHORIZATION-MATRIX.md, `patient` holds none of the ipd.* keys —
  // IPD visibility for patients is explicitly out of scope for this step.
  // The row-level ownership check (assertCanAccessAdmission) exists as
  // forward-compatible defense-in-depth for if/when that changes, but is
  // never reached today since the permission gate denies first.
  const res = await client.get(`/api/ipd/admissions/${admissionId}`, { token: patientAlphaToken });
  assert.equal(res.status, 403);
});

test('Generic status endpoint rejects an invalid transition (Requested -> Active)', async () => {
  const res = await client.patch(`/api/ipd/admissions/${admissionId}/status`, {
    token: nurseToken,
    body: { status: 'Active' },
  });
  assert.equal(res.status, 409);
});

test('Assigning a bed claims it atomically and advances Requested -> Admitted', async () => {
  const res = await client.post(`/api/ipd/admissions/${admissionId}/bed-assignment`, {
    token: nurseToken,
    body: { bedId: bedAId },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.admission.status, 'Admitted');
  assert.equal(res.body.data.admission.currentBedId, bedAId);

  const bed = await client.get(`/api/ipd/beds/${bedAId}`, { token: nurseToken });
  assert.equal(bed.body.data.bed.status, 'Occupied');
});

test('Assigning an already-occupied bed to a second admission fails with 409 (no double-booking)', async () => {
  const admit2 = await client.post('/api/ipd/admissions', {
    token: nurseToken,
    body: { patientId: patientTwoId, admittingDoctorId: doctorAId, reason: 'Second demo admission' },
  });
  assert.equal(admit2.status, 201);
  const admission2Id = admit2.body.data.admission._id;

  const claim = await client.post(`/api/ipd/admissions/${admission2Id}/bed-assignment`, {
    token: nurseToken,
    body: { bedId: bedAId },
  });
  assert.equal(claim.status, 409);
});

test('Admission moves Admitted -> Active via generic status endpoint', async () => {
  const res = await client.patch(`/api/ipd/admissions/${admissionId}/status`, {
    token: nurseToken,
    body: { status: 'Active' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.admission.status, 'Active');
});

// ---------------------------------------------------------------------------
// Vitals
// ---------------------------------------------------------------------------

test('Nursing can record vitals within valid ranges', async () => {
  const res = await client.post(`/api/nursing/admissions/${admissionId}/vitals`, {
    token: nurseToken,
    body: { temperatureC: 37.2, heartRate: 80, bpSystolic: 120, bpDiastolic: 80, spo2: 97 },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.vitals.heartRate, 80);
});

test('Vitals recording rejects an out-of-range value', async () => {
  const res = await client.post(`/api/nursing/admissions/${admissionId}/vitals`, {
    token: nurseToken,
    body: { heartRate: 999 },
  });
  assert.equal(res.status, 400);
});

test('Vitals recording rejects bpSystolic <= bpDiastolic', async () => {
  const res = await client.post(`/api/nursing/admissions/${admissionId}/vitals`, {
    token: nurseToken,
    body: { bpSystolic: 80, bpDiastolic: 90 },
  });
  assert.equal(res.status, 400);
});

test('Vitals recording rejects an empty payload (no readings at all)', async () => {
  const res = await client.post(`/api/nursing/admissions/${admissionId}/vitals`, {
    token: nurseToken,
    body: {},
  });
  assert.equal(res.status, 400);
});

test('Doctor (no ipd.vitals.record) cannot record vitals', async () => {
  const res = await client.post(`/api/nursing/admissions/${admissionId}/vitals`, {
    token: doctorAToken,
    body: { heartRate: 75 },
  });
  assert.equal(res.status, 403);
});

// ---------------------------------------------------------------------------
// Nursing notes + amendment
// ---------------------------------------------------------------------------

let noteId;

test('Nursing can create a nursing note', async () => {
  const res = await client.post(`/api/nursing/admissions/${admissionId}/notes`, {
    token: nurseToken,
    body: { noteType: 'General', content: 'Patient resting comfortably.' },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.note.status, 'Active');
  noteId = res.body.data.note._id;
});

test('Amending a nursing note snapshots the previous content and flips status to Amended', async () => {
  const res = await client.patch(`/api/nursing/admissions/${admissionId}/notes/${noteId}`, {
    token: nurseToken,
    body: { content: 'Patient resting comfortably; corrected note.', reason: 'Typo correction' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.note.status, 'Amended');
  assert.equal(res.body.data.note.amendments.length, 1);
  assert.equal(res.body.data.note.amendments[0].previousValues.content, 'Patient resting comfortably.');
});

test('Amending a nursing note without a reason is rejected', async () => {
  const res = await client.patch(`/api/nursing/admissions/${admissionId}/notes/${noteId}`, {
    token: nurseToken,
    body: { content: 'Missing reason' },
  });
  assert.equal(res.status, 400);
});

// ---------------------------------------------------------------------------
// Transfer
// ---------------------------------------------------------------------------

test('Transfer moves the admission to a new bed and frees the old one', async () => {
  const res = await client.post(`/api/ipd/admissions/${admissionId}/transfer`, {
    token: nurseToken,
    body: { bedId: bedBId, reason: 'Moved to a quieter room' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.admission.currentBedId, bedBId);
  assert.equal(res.body.data.admission.status, 'Active');

  const oldBed = await client.get(`/api/ipd/beds/${bedAId}`, { token: nurseToken });
  assert.equal(oldBed.body.data.bed.status, 'Available');
  const newBed = await client.get(`/api/ipd/beds/${bedBId}`, { token: nurseToken });
  assert.equal(newBed.body.data.bed.status, 'Occupied');
});

test('Transfer history is preserved as multiple BedAssignment rows', async () => {
  const res = await client.get(`/api/ipd/admissions/${admissionId}/bed-assignments`, { token: nurseToken });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.items.length, 2);
  assert.equal(res.body.data.items.filter((a) => a.status === 'Released').length, 1);
  assert.equal(res.body.data.items.filter((a) => a.status === 'Active').length, 1);
});

test('Transfer to the same bed the patient is already in is rejected', async () => {
  const res = await client.post(`/api/ipd/admissions/${admissionId}/transfer`, {
    token: nurseToken,
    body: { bedId: bedBId },
  });
  assert.equal(res.status, 400);
});

// ---------------------------------------------------------------------------
// Discharge
// ---------------------------------------------------------------------------

test('Discharge releases the bed and sets the admission to Discharged', async () => {
  const res = await client.post(`/api/ipd/admissions/${admissionId}/discharge`, {
    token: nurseToken,
    body: { dischargeReason: 'Recovered', dischargeSummary: 'Discharged in stable condition.' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.admission.status, 'Discharged');
  assert.equal(res.body.data.admission.currentBedId, null);

  const bed = await client.get(`/api/ipd/beds/${bedBId}`, { token: nurseToken });
  assert.equal(bed.body.data.bed.status, 'Available');
});

test('A discharged admission cannot be discharged again', async () => {
  const res = await client.post(`/api/ipd/admissions/${admissionId}/discharge`, {
    token: nurseToken,
    body: { dischargeReason: 'Already discharged' },
  });
  assert.equal(res.status, 409);
});

test('Vitals cannot be recorded against a discharged admission', async () => {
  const res = await client.post(`/api/nursing/admissions/${admissionId}/vitals`, {
    token: nurseToken,
    body: { heartRate: 72 },
  });
  assert.equal(res.status, 409);
});

test('A discharged admission cannot be edited', async () => {
  const res = await client.patch(`/api/ipd/admissions/${admissionId}`, {
    token: nurseToken,
    body: { reason: 'Trying to edit after discharge' },
  });
  assert.equal(res.status, 409);
});
