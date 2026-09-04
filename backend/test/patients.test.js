import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestDb, stopTestDb } from './helpers/testServer.js';
import { createClient } from './helpers/httpClient.js';

let app;
let server;
let client;
let Patient;
let User;
let connectDB;
let seedAdmin;
let baseUrl;

const ADMIN_EMAIL = 'admin@shafran.test';
const ADMIN_PASSWORD = 'SuperSecretAdminPass1!';

let adminToken;
let receptionistToken;
let workerToken;

before(async () => {
  await startTestDb();

  process.env.ADMIN_EMAIL = ADMIN_EMAIL;
  process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
  process.env.ADMIN_NAME = 'Test Admin';

  ({ default: app } = await import('../src/app.js'));
  ({ connectDB } = await import('../src/config/db.js'));
  ({ Patient } = await import('../src/models/Patient.js'));
  ({ User } = await import('../src/models/User.js'));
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

  const receptionistCreate = await client.post('/api/users', {
    token: adminToken,
    body: {
      name: 'Reception User',
      email: 'reception@shafran.test',
      role: 'receptionist',
      tempPassword: 'ReceptionTempPass1!',
    },
  });
  assert.equal(receptionistCreate.status, 201);
  const receptionistLogin = await client.post('/api/auth/login', {
    body: { identifier: 'reception@shafran.test', password: 'ReceptionTempPass1!' },
    withCookie: false,
  });
  receptionistToken = receptionistLogin.body.data.accessToken;

  const workerCreate = await client.post('/api/users', {
    token: adminToken,
    body: {
      name: 'Worker User',
      email: 'worker@shafran.test',
      role: 'worker',
      tempPassword: 'WorkerTempPass1!',
    },
  });
  assert.equal(workerCreate.status, 201);
  const workerLogin = await client.post('/api/auth/login', {
    body: { identifier: 'worker@shafran.test', password: 'WorkerTempPass1!' },
    withCookie: false,
  });
  workerToken = workerLogin.body.data.accessToken;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await stopTestDb();
});

// ---------------------------------------------------------------------------
// 21-22. Foundation from Step 1/2 still works
// ---------------------------------------------------------------------------

test('21. Step 1 health endpoint still works', async () => {
  const res = await client.get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.data.message, 'Shafran HMS API is running');
});

test('22. Step 2 login/auth/me still works', async () => {
  const res = await client.get('/api/auth/me', { token: adminToken });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.user.email, ADMIN_EMAIL);
});

// ---------------------------------------------------------------------------
// 1-2. Creation permission
// ---------------------------------------------------------------------------

let patientAMrn;
let patientAId;

test('1. Admin can create patient', async () => {
  const res = await client.post('/api/patients', {
    token: adminToken,
    body: {
      name: 'Zebo Nazarova',
      gender: 'Female',
      dob: '1992-03-14',
      phone: '+992700111222',
      email: 'zebo.nazarova@example.test',
      nationality: 'Tajik',
      country: 'Tajikistan',
      preferredLanguage: 'tg',
      passportId: 'TJ1234567',
    },
  });
  assert.equal(res.status, 201);
  assert.match(res.body.data.patient.mrn, /^SH-\d{4}-\d{6}$/);
  patientAMrn = res.body.data.patient.mrn;
  patientAId = res.body.data.patient._id;
});

test('2. Receptionist with patients.create can create patient', async () => {
  const res = await client.post('/api/patients', {
    token: receptionistToken,
    body: {
      name: 'Otabek Yusupov',
      gender: 'Male',
      dob: '1988-07-01',
      phone: '+992700333444',
      email: 'otabek.yusupov@example.test',
    },
  });
  assert.equal(res.status, 201);
  assert.match(res.body.data.patient.mrn, /^SH-\d{4}-\d{6}$/);
});

// ---------------------------------------------------------------------------
// 3-4. MRN uniqueness
// ---------------------------------------------------------------------------

test('3. Patient receives a unique, server-generated MRN', async () => {
  const res = await client.post('/api/patients', {
    token: adminToken,
    body: { name: 'Another Patient', gender: 'Male', phone: '+992700555666' },
  });
  assert.equal(res.status, 201);
  assert.notEqual(res.body.data.patient.mrn, patientAMrn);
});

test('4. Concurrent patient creations never collide on MRN', async () => {
  const [r1, r2, r3] = await Promise.all([
    client.post('/api/patients', {
      token: adminToken,
      body: { name: 'Concurrent One', gender: 'Male', phone: '+992700000001' },
    }),
    client.post('/api/patients', {
      token: adminToken,
      body: { name: 'Concurrent Two', gender: 'Male', phone: '+992700000002' },
    }),
    client.post('/api/patients', {
      token: adminToken,
      body: { name: 'Concurrent Three', gender: 'Male', phone: '+992700000003' },
    }),
  ]);
  const mrns = [r1, r2, r3].map((r) => r.body.data.patient.mrn);
  assert.equal(new Set(mrns).size, 3, 'expected 3 distinct MRNs');
});

test('5. Existing MRN cannot be duplicated at the database level', async () => {
  await assert.rejects(
    () =>
      Patient.create({
        name: 'Duplicate MRN Attempt',
        gender: 'Male',
        mrn: patientAMrn,
        registrationChannel: 'Reception',
      }),
    (err) => err.code === 11000,
  );
});

// ---------------------------------------------------------------------------
// 6-9. Search
// ---------------------------------------------------------------------------

test('6. Search by MRN works', async () => {
  const res = await client.get(`/api/patients/search?q=${encodeURIComponent(patientAMrn)}`, {
    token: receptionistToken,
  });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.items.some((p) => p.mrn === patientAMrn));
});

test('7. Search by name works', async () => {
  const res = await client.get('/api/patients/search?q=Zebo', { token: receptionistToken });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.items.some((p) => p.name === 'Zebo Nazarova'));
});

test('8. Search by phone works', async () => {
  const res = await client.get('/api/patients/search?q=700111222', { token: receptionistToken });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.items.some((p) => p.mrn === patientAMrn));
});

test('9. Search by passport/ID works', async () => {
  const res = await client.get('/api/patients/search?q=TJ1234567', { token: receptionistToken });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.items.some((p) => p.mrn === patientAMrn));
});

// ---------------------------------------------------------------------------
// 10. Duplicate detection on create
// ---------------------------------------------------------------------------

test('10. Duplicate patient detection works on create', async () => {
  const res = await client.post('/api/patients', {
    token: receptionistToken,
    body: { name: 'Zebo N. (duplicate attempt)', gender: 'Female', phone: '+992700111222' },
  });
  assert.equal(res.status, 409);
  assert.equal(res.body.data.candidate.mrn, patientAMrn);
});

test('10b. force:true bypasses the duplicate check deliberately', async () => {
  const res = await client.post('/api/patients', {
    token: receptionistToken,
    body: { name: 'Zebo N. (create anyway)', gender: 'Female', phone: '+992700111222', force: true },
  });
  assert.equal(res.status, 201);
  assert.notEqual(res.body.data.patient.mrn, patientAMrn);
});

// ---------------------------------------------------------------------------
// 11-12. Authorization
// ---------------------------------------------------------------------------

test('11. Unauthorized user cannot create patient', async () => {
  const res = await client.post('/api/patients', {
    token: workerToken,
    body: { name: 'Should Not Exist', gender: 'Male', phone: '+992700999888' },
  });
  assert.equal(res.status, 403);
});

test('12. Unauthorized user cannot update patient', async () => {
  const res = await client.patch(`/api/patients/${patientAId}`, {
    token: workerToken,
    body: { address: 'Hacked address' },
  });
  assert.equal(res.status, 403);
});

// ---------------------------------------------------------------------------
// 13-15. Patient self-registration, IDOR, self-link tampering
// ---------------------------------------------------------------------------

let patientAPortalToken;
let patientBPortalToken;
let patientBId;

test('setup: two patients self-register', async () => {
  const regA = await client.post('/api/auth/register-patient', {
    body: {
      patientForm: {
        name: 'Patient Alpha',
        gender: 'Male',
        phone: '+992701000001',
        email: 'patient.alpha@example.test',
      },
      accountForm: { password: 'PatientAlphaPass1!' },
    },
    withCookie: false,
  });
  assert.equal(regA.status, 201);

  const regB = await client.post('/api/auth/register-patient', {
    body: {
      patientForm: {
        name: 'Patient Bravo',
        gender: 'Female',
        phone: '+992701000002',
        email: 'patient.bravo@example.test',
      },
      accountForm: { password: 'PatientBravoPass1!' },
    },
    withCookie: false,
  });
  assert.equal(regB.status, 201);
  patientBId = regB.body.data.patient._id;

  const loginA = await client.post('/api/auth/login', {
    body: { identifier: 'patient.alpha@example.test', password: 'PatientAlphaPass1!' },
    withCookie: false,
  });
  patientAPortalToken = loginA.body.data.accessToken;

  const loginB = await client.post('/api/auth/login', {
    body: { identifier: 'patient.bravo@example.test', password: 'PatientBravoPass1!' },
    withCookie: false,
  });
  patientBPortalToken = loginB.body.data.accessToken;
});

test('13. Patient A cannot read Patient B (IDOR)', async () => {
  const res = await client.get(`/api/patients/${patientBId}`, { token: patientAPortalToken });
  assert.equal(res.status, 404);
});

test('14. Patient A cannot update Patient B (IDOR)', async () => {
  const res = await client.patch(`/api/patients/${patientBId}`, {
    token: patientAPortalToken,
    body: { address: 'Attacker-controlled address' },
  });
  assert.equal(res.status, 404);
});

test('14b. Patient CAN read and update their own record', async () => {
  const meRes = await client.get('/api/auth/me', { token: patientAPortalToken });
  const ownPatientId = meRes.body.data.user.patientId;

  const getRes = await client.get(`/api/patients/${ownPatientId}`, { token: patientAPortalToken });
  assert.equal(getRes.status, 200);

  const patchRes = await client.patch(`/api/patients/${ownPatientId}`, {
    token: patientAPortalToken,
    body: { address: 'My new address, self-edited' },
  });
  assert.equal(patchRes.status, 200);
  assert.equal(patchRes.body.data.patient.address, 'My new address, self-edited');
});

test('15. Patient cannot change staff-only / identity fields on their own record', async () => {
  const meRes = await client.get('/api/auth/me', { token: patientAPortalToken });
  const ownPatientId = meRes.body.data.user.patientId;

  const res = await client.patch(`/api/patients/${ownPatientId}`, {
    token: patientAPortalToken,
    body: { status: 'Inactive', referredBy: 'Self-tampered' },
  });
  assert.equal(res.status, 403);

  // mrn/patientId linkage has no exposed edit path at all — `mrn` isn't
  // even a recognized field on the update schema (it's never
  // client-settable by anyone, staff included), so it's stripped before
  // validation even resolves, and the now-empty body is rejected as
  // "no fields to update" rather than reaching the per-role allowlist
  // check. Confirm the attempt fails either way, and that it is a no-op.
  const mrnAttempt = await client.patch(`/api/patients/${ownPatientId}`, {
    token: patientAPortalToken,
    body: { mrn: 'SH-2000-999999' },
  });
  assert.equal(mrnAttempt.status, 400);

  const afterAttempt = await client.get(`/api/patients/${ownPatientId}`, { token: patientAPortalToken });
  assert.notEqual(afterAttempt.body.data.patient.mrn, 'SH-2000-999999');
});

// ---------------------------------------------------------------------------
// 16. Password hash never returned
// ---------------------------------------------------------------------------

test('16. Password hash is never returned from any patient/account endpoint', async () => {
  const regRes = await client.get('/api/auth/me', { token: patientAPortalToken });
  assert.equal(regRes.body.data.user.passwordHash, undefined);

  const listRes = await client.get('/api/patients', { token: adminToken });
  for (const p of listRes.body.data.items) {
    assert.equal(p.passwordHash, undefined);
  }
});

// ---------------------------------------------------------------------------
// 17. Rate limiting on public registration
// ---------------------------------------------------------------------------

test('17. Public registration is rate limited', async () => {
  let sawRateLimited = false;
  for (let i = 0; i < 8; i += 1) {
    // Reuse Patient Alpha's already-registered phone/email so every call
    // resolves fast as a 409 duplicate without creating more data — the
    // rate limiter counts attempts regardless of outcome.
    // eslint-disable-next-line no-await-in-loop
    const res = await client.post('/api/auth/register-patient', {
      body: {
        patientForm: {
          name: 'Rate Limit Probe',
          gender: 'Male',
          phone: '+992701000001',
          email: 'patient.alpha@example.test',
        },
        accountForm: { password: 'RateLimitProbe1!' },
      },
      withCookie: false,
    });
    if (res.status === 429) {
      sawRateLimited = true;
      break;
    }
  }
  assert.equal(sawRateLimited, true, 'expected a 429 after exceeding the registration rate limit');
});

// ---------------------------------------------------------------------------
// 18-19. Validation & injection
// ---------------------------------------------------------------------------

test('18. Invalid patient data is rejected', async () => {
  const res = await client.post('/api/patients', {
    token: adminToken,
    body: { name: 'A', gender: 'Not-a-gender' },
  });
  assert.equal(res.status, 400);
});

test('19a. NoSQL injection in patient creation is rejected', async () => {
  const res = await client.post('/api/patients', {
    token: adminToken,
    body: { name: 'Injector', gender: 'Male', phone: { $gt: '' } },
  });
  assert.equal(res.status, 400);
});

test('19b. NoSQL injection in search query is rejected', async () => {
  const res = await client.get('/api/patients/search?q[$ne]=null', { token: adminToken });
  assert.equal(res.status, 400);
});

test('19c. Malformed ObjectId in :id param is rejected, not cast-errored', async () => {
  const res = await client.get('/api/patients/not-a-valid-id', { token: adminToken });
  assert.equal(res.status, 400);
});

// ---------------------------------------------------------------------------
// 20. Disabled account blocked from patient APIs
// ---------------------------------------------------------------------------

test('20. Disabled account cannot access protected patient APIs', async () => {
  const meRes = await client.get('/api/auth/me', { token: receptionistToken });
  const receptionistId = meRes.body.data.user._id;

  const disableRes = await client.patch(`/api/users/${receptionistId}/status`, {
    token: adminToken,
    body: { isActive: false },
  });
  assert.equal(disableRes.status, 200);

  const res = await client.get('/api/patients', { token: receptionistToken });
  assert.equal(res.status, 403);
});

// ---------------------------------------------------------------------------
// Extra: account-linking security (§8/§18 — account takeover via linking)
// ---------------------------------------------------------------------------

test('extra: linking with wrong contact info is rejected (prevents MRN-only takeover)', async () => {
  const target = await Patient.create({
    name: 'Unlinked Patient',
    gender: 'Male',
    mrn: 'SH-9999-000001',
    phone: '+992709998888',
    email: 'unlinked.patient@example.test',
    registrationChannel: 'Reception',
  });

  const res = await client.post('/api/auth/register-patient/link', {
    body: {
      patientId: String(target._id),
      accountForm: { email: 'attacker@example.test', password: 'AttackerPass123!' },
    },
    withCookie: false,
  });
  assert.equal(res.status, 403);

  const stillUnlinked = await Patient.findById(target._id);
  assert.equal(stillUnlinked.userId, undefined);
});

test('extra: linking with correct contact info succeeds', async () => {
  const target = await Patient.create({
    name: 'Linkable Patient',
    gender: 'Female',
    mrn: 'SH-9999-000002',
    phone: '+992709997777',
    email: 'linkable.patient@example.test',
    registrationChannel: 'Reception',
  });

  const res = await client.post('/api/auth/register-patient/link', {
    body: {
      patientId: String(target._id),
      accountForm: { email: 'linkable.patient@example.test', password: 'LinkablePass123!' },
    },
    withCookie: false,
  });
  assert.equal(res.status, 201);

  const linked = await Patient.findById(target._id);
  assert.ok(linked.userId);
});

test('extra: a second link attempt on an already-linked patient fails', async () => {
  const target = await Patient.findOne({ mrn: 'SH-9999-000002' });
  const res = await client.post('/api/auth/register-patient/link', {
    body: {
      patientId: String(target._id),
      accountForm: { email: 'linkable.patient@example.test', password: 'AnotherPass123!' },
    },
    withCookie: false,
  });
  assert.equal(res.status, 409);
});

test('extra: mass assignment on create is ignored — client cannot set mrn/status/createdBy', async () => {
  const res = await client.post('/api/patients', {
    token: adminToken,
    body: {
      name: 'Mass Assignment Attempt',
      gender: 'Male',
      phone: '+992701999999',
      mrn: 'SH-1111-000001',
      status: 'Inactive',
      createdBy: '000000000000000000000000',
      registrationChannel: 'Self',
    },
  });
  assert.equal(res.status, 201);
  assert.notEqual(res.body.data.patient.mrn, 'SH-1111-000001');
  assert.equal(res.body.data.patient.status, 'Active');
});
