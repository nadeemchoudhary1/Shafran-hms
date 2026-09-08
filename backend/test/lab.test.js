import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestDb, stopTestDb } from './helpers/testServer.js';
import { createClient } from './helpers/httpClient.js';

let app;
let server;
let client;
let connectDB;
let seedAdmin;
let LabOrder;
let Consultation;
let baseUrl;

const ADMIN_EMAIL = 'admin@shafran.test';
const ADMIN_PASSWORD = 'SuperSecretAdminPass1!';

let adminToken;
let receptionistToken;
let workerToken;
let pharmacistToken;
let doctorAToken;
let doctorAId;
let labTechToken;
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

before(async () => {
  await startTestDb();

  process.env.ADMIN_EMAIL = ADMIN_EMAIL;
  process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
  process.env.ADMIN_NAME = 'Test Admin';

  ({ default: app } = await import('../src/app.js'));
  ({ connectDB } = await import('../src/config/db.js'));
  ({ seedAdmin } = await import('../src/seed/seedAdmin.js'));
  ({ LabOrder } = await import('../src/models/LabOrder.js'));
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

  const pharmacist = await makeStaff('pharmacist', 'pharmacist@shafran.test', 'PharmacistTempPass1!');
  pharmacistToken = pharmacist.token;

  const doctorA = await makeStaff('doctor', 'doctor.a@shafran.test', 'DoctorATempPass1!');
  doctorAToken = doctorA.token;
  doctorAId = doctorA.id;

  const labTech = await makeStaff('lab', 'lab.tech@shafran.test', 'LabTechTempPass1!');
  labTechToken = labTech.token;

  const patientOneRes = await client.post('/api/patients', {
    token: adminToken,
    body: { name: 'Patient One', gender: 'Male', phone: '+992704000001' },
  });
  patientOneId = patientOneRes.body.data.patient._id;

  const patientTwoRes = await client.post('/api/patients', {
    token: adminToken,
    body: { name: 'Patient Two', gender: 'Female', phone: '+992704000002' },
  });
  patientTwoId = patientTwoRes.body.data.patient._id;

  const regAlpha = await client.post('/api/auth/register-patient', {
    body: {
      patientForm: { name: 'Portal Alpha', gender: 'Male', phone: '+992704100001', email: 'lab.alpha@example.test' },
      accountForm: { password: 'PortalAlphaPass1!' },
    },
    withCookie: false,
  });
  patientAlphaId = regAlpha.body.data.patient._id;
  const loginAlpha = await client.post('/api/auth/login', {
    body: { identifier: 'lab.alpha@example.test', password: 'PortalAlphaPass1!' },
    withCookie: false,
  });
  patientAlphaToken = loginAlpha.body.data.accessToken;

  const regBravo = await client.post('/api/auth/register-patient', {
    body: {
      patientForm: { name: 'Portal Bravo', gender: 'Female', phone: '+992704100002', email: 'lab.bravo@example.test' },
      accountForm: { password: 'PortalBravoPass1!' },
    },
    withCookie: false,
  });
  const loginBravo = await client.post('/api/auth/login', {
    body: { identifier: 'lab.bravo@example.test', password: 'PortalBravoPass1!' },
    withCookie: false,
  });
  patientBravoToken = loginBravo.body.data.accessToken;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await stopTestDb();
});

// ---------------------------------------------------------------------------
// 27-31. Foundation from Steps 1-5 still works
// ---------------------------------------------------------------------------

test('27. Step 1 health endpoint still works', async () => {
  assert.equal((await client.get('/api/health')).status, 200);
});

test('28. Step 2 authentication still works', async () => {
  assert.equal((await client.get('/api/auth/me', { token: adminToken })).status, 200);
});

test('29. Step 3 patient APIs still work', async () => {
  assert.equal((await client.get(`/api/patients/${patientOneId}`, { token: adminToken })).status, 200);
});

test('30. Step 4 appointment/visit APIs still work', async () => {
  assert.equal((await client.get('/api/appointments', { token: receptionistToken })).status, 200);
});

test('31. Step 5 consultation APIs still work', async () => {
  assert.equal((await client.get('/api/consultations', { token: doctorAToken })).status, 200);
});

// ---------------------------------------------------------------------------
// 1-2, 7. Create authorization
// ---------------------------------------------------------------------------

let visitOneId;
let labOrderOneId;

test('1. Authorized doctor can create lab order', async () => {
  visitOneId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 1, '10:00');

  const res = await client.post('/api/lab/orders', {
    token: doctorAToken,
    body: {
      visitId: visitOneId,
      tests: [{ name: 'Complete Blood Count' }, { name: 'Fasting Blood Sugar' }],
      priority: 'Routine',
      clinicalIndication: 'Routine screening',
    },
  });
  assert.equal(res.status, 201);
  assert.match(res.body.data.order.orderNo, /^LAB-\d{6}$/);
  assert.equal(res.body.data.order.status, 'Pending');
  assert.equal(res.body.data.order.doctorId, doctorAId);
  labOrderOneId = res.body.data.order._id;
});

test('2. Unauthorized user cannot create lab order', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 2, '09:00');
  const res = await client.post('/api/lab/orders', {
    token: workerToken,
    body: { visitId, tests: [{ name: 'CBC' }] },
  });
  assert.equal(res.status, 403);
});

test('7. Patient cannot create a lab order (for anyone, including themselves)', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientAlphaId, doctorAId, 2, '10:00');
  const res = await client.post('/api/lab/orders', {
    token: patientAlphaToken,
    body: { visitId, tests: [{ name: 'CBC' }] },
  });
  assert.equal(res.status, 403);
});

// ---------------------------------------------------------------------------
// 3-6. Relationship integrity
// ---------------------------------------------------------------------------

test('3-4. Lab order must reference a valid, existing visit', async () => {
  const res = await client.post('/api/lab/orders', {
    token: doctorAToken,
    body: { visitId: '000000000000000000000000', tests: [{ name: 'CBC' }] },
  });
  assert.equal(res.status, 404);
});

test('5. Patient/visit mismatch is rejected', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 3, '10:00');
  const res = await client.post('/api/lab/orders', {
    token: doctorAToken,
    body: { visitId, patientId: patientTwoId, tests: [{ name: 'CBC' }] },
  });
  assert.equal(res.status, 400);
});

test('6. Consultation/visit mismatch is rejected', async () => {
  // A consultation that belongs to a different visit entirely.
  const otherVisitId = await checkInNewVisit(receptionistToken, patientTwoId, doctorAId, 4, '10:00');
  const consultRes = await client.post('/api/consultations', {
    token: doctorAToken,
    body: { visitId: otherVisitId, chiefComplaint: 'Unrelated consultation' },
  });
  assert.equal(consultRes.status, 201);
  const foreignConsultationId = consultRes.body.data.consultation._id;

  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 5, '10:00');
  const res = await client.post('/api/lab/orders', {
    token: doctorAToken,
    body: { visitId, consultationId: foreignConsultationId, tests: [{ name: 'CBC' }] },
  });
  assert.equal(res.status, 400);
});

// ---------------------------------------------------------------------------
// 8-12. Lab technician access, sample collection
// ---------------------------------------------------------------------------

test('8. Laboratory user can view authorized lab orders', async () => {
  const res = await client.get('/api/lab/orders', { token: labTechToken });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.items.length > 0);
});

test('9-11. Sample collection works; collector/timestamp are server-derived', async () => {
  const res = await client.patch(`/api/lab/orders/${labOrderOneId}/sample`, {
    token: labTechToken,
    body: { sampleType: 'Venous blood', collectedBy: '000000000000000000000000' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.order.status, 'Sample Collected');
  assert.match(res.body.data.order.sample.accessionNumber, /^ACC-\d{6}$/);

  const meRes = await client.get('/api/auth/me', { token: labTechToken });
  assert.equal(res.body.data.order.sample.collectedBy, meRes.body.data.user._id);
  assert.notEqual(res.body.data.order.sample.collectedBy, '000000000000000000000000');

  const collectedAt = new Date(res.body.data.order.sample.collectedAt);
  assert.ok(Date.now() - collectedAt.getTime() < 60_000);
});

test('12. Duplicate sample accession number is prevented at the database level', async () => {
  const order = await LabOrder.findById(labOrderOneId);
  const accessionNumber = order.sample.accessionNumber;

  await assert.rejects(
    () =>
      LabOrder.create({
        orderNo: 'LAB-999999',
        patientId: order.patientId,
        visitId: order.visitId,
        doctorId: order.doctorId,
        orderedAt: new Date(),
        tests: [{ name: 'CBC' }],
        status: 'Sample Collected',
        sample: { accessionNumber, sampleType: 'Venous blood', collectedAt: new Date(), collectedBy: order.createdBy },
      }),
    (err) => err.code === 11000,
  );
});

// ---------------------------------------------------------------------------
// 13-18. Result entry, verification, lock, invalid transitions
// ---------------------------------------------------------------------------

test('13. Result entry works', async () => {
  const toTesting = await client.patch(`/api/lab/orders/${labOrderOneId}/status`, {
    token: labTechToken,
    body: { status: 'Testing' },
  });
  assert.equal(toTesting.status, 200);

  const res = await client.patch(`/api/lab/orders/${labOrderOneId}/results`, {
    token: labTechToken,
    body: {
      results: [
        { name: 'Complete Blood Count', resultValue: 'Normal', abnormalFlag: 'Normal' },
        { name: 'Fasting Blood Sugar', resultValue: '95', unit: 'mg/dL', referenceRange: '70-100', abnormalFlag: 'Normal' },
      ],
    },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.order.status, 'Result Entered');
});

test('14. Unauthorized user cannot enter results', async () => {
  const res = await client.patch(`/api/lab/orders/${labOrderOneId}/results`, {
    token: receptionistToken,
    body: { results: [{ name: 'Complete Blood Count', resultValue: 'tampered' }] },
  });
  assert.equal(res.status, 403);
});

test('16. Unauthorized user cannot verify results', async () => {
  const res = await client.patch(`/api/lab/orders/${labOrderOneId}/verify`, { token: doctorAToken });
  assert.equal(res.status, 403);
});

test('15. Result verification works', async () => {
  const res = await client.patch(`/api/lab/orders/${labOrderOneId}/verify`, { token: labTechToken });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.order.status, 'Report Ready');
  assert.ok(res.body.data.order.verifiedAt);
  assert.ok(res.body.data.order.reportReadyAt);

  const meRes = await client.get('/api/auth/me', { token: labTechToken });
  assert.equal(res.body.data.order.verifiedBy, meRes.body.data.user._id);
});

test('17. Verified/report-ready order cannot be silently modified', async () => {
  // Use labTechToken, not doctorAToken — the point is that even a caller
  // who legitimately holds lab.edit is blocked once the order is locked,
  // not merely that an unpermissioned caller is blocked (that's §14).
  const res = await client.patch(`/api/lab/orders/${labOrderOneId}`, {
    token: labTechToken,
    body: { clinicalIndication: 'Trying to silently rewrite history' },
  });
  assert.equal(res.status, 409);

  const check = await LabOrder.findById(labOrderOneId);
  assert.notEqual(check.clinicalIndication, 'Trying to silently rewrite history');
});

test('18. Invalid status transition is rejected', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 6, '10:00');
  const create = await client.post('/api/lab/orders', {
    token: doctorAToken,
    body: { visitId, tests: [{ name: 'CBC' }] },
  });
  const id = create.body.data.order._id;

  // Pending -> Testing directly (skipping Sample Collected) is not legal.
  const res = await client.patch(`/api/lab/orders/${id}/status`, {
    token: labTechToken,
    body: { status: 'Testing' },
  });
  assert.equal(res.status, 400);
});

// ---------------------------------------------------------------------------
// 19-23. Patient / doctor / role access to reports
// ---------------------------------------------------------------------------

let alphaLabOrderId;

test('setup: report-ready lab order for a self-registered patient', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientAlphaId, doctorAId, 8, '10:00');
  const create = await client.post('/api/lab/orders', {
    token: doctorAToken,
    body: { visitId, tests: [{ name: 'Hemoglobin' }] },
  });
  alphaLabOrderId = create.body.data.order._id;

  await client.patch(`/api/lab/orders/${alphaLabOrderId}/sample`, { token: labTechToken, body: { sampleType: 'Venous blood' } });
  await client.patch(`/api/lab/orders/${alphaLabOrderId}/status`, { token: labTechToken, body: { status: 'Testing' } });
  await client.patch(`/api/lab/orders/${alphaLabOrderId}/results`, {
    token: labTechToken,
    body: { results: [{ name: 'Hemoglobin', resultValue: '14.2', unit: 'g/dL', referenceRange: '13.0-17.0', abnormalFlag: 'Normal' }] },
  });
});

test('21. Patient cannot see an unverified (Result Entered) order', async () => {
  const res = await client.get(`/api/lab/orders/${alphaLabOrderId}`, { token: patientAlphaToken });
  assert.equal(res.status, 404);
});

test('19. Patient can see own Report Ready result', async () => {
  const verify = await client.patch(`/api/lab/orders/${alphaLabOrderId}/verify`, { token: labTechToken });
  assert.equal(verify.status, 200);

  const res = await client.get(`/api/lab/orders/${alphaLabOrderId}`, { token: patientAlphaToken });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.order.status, 'Report Ready');
});

test('20. Patient cannot see another patient report', async () => {
  const res = await client.get(`/api/lab/orders/${alphaLabOrderId}`, { token: patientBravoToken });
  assert.equal(res.status, 404);
});

test('22. Doctor can view authorized verified report', async () => {
  const res = await client.get(`/api/lab/orders/${alphaLabOrderId}`, { token: doctorAToken });
  assert.equal(res.status, 200);
});

test('22b. Issue 3: a doctor who did not order it cannot view another patient\'s lab result (IDOR guard)', async () => {
  const createRes = await client.post('/api/users', {
    token: adminToken,
    body: { name: 'doctor User B', email: 'doctor.b.lab@shafran.test', role: 'doctor', tempPassword: 'DoctorBLabTempPass1!' },
  });
  assert.equal(createRes.status, 201);
  const loginRes = await client.post('/api/auth/login', {
    body: { identifier: 'doctor.b.lab@shafran.test', password: 'DoctorBLabTempPass1!' },
    withCookie: false,
  });
  const doctorBToken = loginRes.body.data.accessToken;

  const res = await client.get(`/api/lab/orders/${alphaLabOrderId}`, { token: doctorBToken });
  assert.equal(res.status, 404);

  const listRes = await client.get('/api/lab/orders', { token: doctorBToken });
  assert.equal(listRes.status, 200);
  assert.ok(!listRes.body.data.items.some((o) => o._id === alphaLabOrderId));
});

test('23. Unrelated roles cannot access lab clinical data', async () => {
  const res = await client.get('/api/lab/orders', { token: pharmacistToken });
  assert.equal(res.status, 403);

  const receptionistRes = await client.get('/api/lab/orders', { token: receptionistToken });
  assert.equal(receptionistRes.status, 403);
});

// ---------------------------------------------------------------------------
// 24-25. Injection / mass assignment
// ---------------------------------------------------------------------------

test('24. NoSQL injection attempts fail', async () => {
  const res = await client.post('/api/lab/orders', {
    token: doctorAToken,
    body: { visitId: { $gt: '' }, tests: [{ name: 'CBC' }] },
  });
  assert.equal(res.status, 400);

  const queryRes = await client.get('/api/lab/orders?status[$ne]=null', { token: doctorAToken });
  assert.equal(queryRes.status, 400);
});

test('25. Mass assignment attempts fail', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 7, '10:00');
  const res = await client.post('/api/lab/orders', {
    token: doctorAToken,
    body: {
      visitId,
      tests: [{ name: 'CBC' }],
      orderNo: 'LAB-000001',
      status: 'Report Ready',
      verifiedBy: '000000000000000000000000',
      verifiedAt: '2000-01-01T00:00:00.000Z',
      createdBy: '000000000000000000000000',
    },
  });
  assert.equal(res.status, 201);
  assert.notEqual(res.body.data.order.orderNo, 'LAB-000001');
  assert.equal(res.body.data.order.status, 'Pending');
  assert.equal(res.body.data.order.verifiedBy, undefined);
});
