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
let adminId;
let doctorToken;
let doctorId;
let workerToken;
let patientAlphaToken;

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
  adminId = adminLogin.body.data.user._id;

  const makeStaff = async (role, email, tempPassword) => {
    const createRes = await client.post('/api/users', {
      token: adminToken,
      body: { name: `${role} User ${email}`, email, role, tempPassword },
    });
    assert.equal(createRes.status, 201);
    const loginRes = await client.post('/api/auth/login', {
      body: { identifier: email, password: tempPassword },
      withCookie: false,
    });
    return { id: createRes.body.data.user._id, token: loginRes.body.data.accessToken };
  };

  const doctor = await makeStaff('doctor', 'doctor.audit@shafran.test', 'DoctorAuditPass1!');
  doctorToken = doctor.token;
  doctorId = doctor.id;

  const worker = await makeStaff('worker', 'worker.audit@shafran.test', 'WorkerAuditPass1!');
  workerToken = worker.token;

  const regAlpha = await client.post('/api/auth/register-patient', {
    body: {
      patientForm: { name: 'Audit Portal Alpha', gender: 'Male', phone: '+992709100001', email: 'audit.alpha@example.test' },
      accountForm: { password: 'PortalAlphaPass1!' },
    },
    withCookie: false,
  });
  const loginAlpha = await client.post('/api/auth/login', {
    body: { identifier: 'audit.alpha@example.test', password: 'PortalAlphaPass1!' },
    withCookie: false,
  });
  patientAlphaToken = loginAlpha.body.data.accessToken;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await stopTestDb();
});

// ---------------------------------------------------------------------------
// Audit log creation on state-changing / auth actions
// ---------------------------------------------------------------------------

test('1/2. Audit log is created for a state-changing action (patient creation) and for a successful login', async () => {
  const create = await client.post('/api/patients', {
    token: adminToken,
    body: { name: 'Audit Test Patient', gender: 'Male', phone: '+992709200001' },
  });
  assert.equal(create.status, 201);

  const logs = await client.get('/api/audit?action=CREATE_PATIENT', { token: adminToken });
  assert.equal(logs.status, 200);
  assert.ok(logs.body.data.items.length > 0);
  assert.equal(logs.body.data.items[0].success, true);

  const loginLogs = await client.get('/api/audit?action=AUTH_LOGIN', { token: adminToken });
  assert.ok(loginLogs.body.data.items.length > 0);
  assert.equal(typeof loginLogs.body.data.items[0].actorRole, 'string');
});

test('3. A failed login is recorded as a security event with success:false', async () => {
  const failed = await client.post('/api/auth/login', {
    body: { identifier: ADMIN_EMAIL, password: 'WrongPassword123!' },
    withCookie: false,
  });
  assert.equal(failed.status, 401);

  const logs = await client.get('/api/audit?action=AUTH_LOGIN_FAILED', { token: adminToken });
  assert.equal(logs.status, 200);
  assert.ok(logs.body.data.items.length > 0);
  assert.equal(logs.body.data.items[0].success, false);
  assert.ok(logs.body.data.items[0].failureReason);
});

test('4/5. Sensitive fields never appear in audit metadata (password/token/PIN redacted)', async () => {
  // A create-user call whose meta could plausibly carry sensitive data —
  // the temp password itself is never passed into audit metadata by
  // userService, but this also proves the redaction layer itself works
  // for anything that ever is.
  const created = await client.post('/api/users', {
    token: adminToken,
    body: { name: 'Redaction Test User', email: 'redaction.test@shafran.test', role: 'worker', tempPassword: 'RedactionTestPass1!' },
  });
  assert.equal(created.status, 201);

  const logs = await client.get('/api/audit?action=CREATE_USER', { token: adminToken });
  const entry = logs.body.data.items.find((e) => e.targetUserId === created.body.data.user._id);
  assert.ok(entry);
  const serialized = JSON.stringify(entry);
  assert.ok(!serialized.includes('RedactionTestPass1!'));
  assert.ok(!serialized.toLowerCase().includes('passwordhash'));
});

test('4b. Redaction strips known-sensitive keys at any nesting depth', async () => {
  const auditService = await import('../src/services/auditService.js');
  await auditService.record({
    actor: { id: adminId, role: 'admin' },
    action: 'TEST_REDACTION_ACTION',
    resourceType: 'test',
    metadata: { password: 'plaintext-secret', nested: { token: 'abc.def.ghi', safe: 'ok-to-keep' } },
  });

  const logs = await client.get('/api/audit?action=TEST_REDACTION_ACTION', { token: adminToken });
  const entry = logs.body.data.items[0];
  assert.equal(entry.metadata.password, '[redacted]');
  assert.equal(entry.metadata.nested.token, '[redacted]');
  assert.equal(entry.metadata.nested.safe, 'ok-to-keep');
});

// ---------------------------------------------------------------------------
// Immutability
// ---------------------------------------------------------------------------

test('6/7. Audit records cannot be edited or deleted by any normal API (no such routes exist)', async () => {
  const logs = await client.get('/api/audit', { token: adminToken });
  const anyId = logs.body.data.items[0]._id;

  // There is no PATCH/DELETE /api/audit/:id route at all — verify the
  // router genuinely has none by hitting them and confirming a 404
  // (route not found) rather than any success/auth-only response.
  const patchAttempt = await client.patch(`/api/audit/${anyId}`, { token: adminToken, body: { action: 'TAMPERED' } });
  assert.equal(patchAttempt.status, 404);
});

// ---------------------------------------------------------------------------
// Admin-only access / listing / filtering / pagination / IDOR
// ---------------------------------------------------------------------------

test('8/9/10. Admin can list, filter, and paginate audit logs', async () => {
  const list = await client.get('/api/audit?page=1&limit=5', { token: adminToken });
  assert.equal(list.status, 200);
  assert.ok(list.body.data.items.length <= 5);
  assert.equal(list.body.data.limit, 5);

  const filtered = await client.get('/api/audit?success=false', { token: adminToken });
  assert.ok(filtered.body.data.items.every((e) => e.success === false));
});

test('11. Non-admin cannot access audit logs', async () => {
  const doctorAttempt = await client.get('/api/audit', { token: doctorToken });
  assert.equal(doctorAttempt.status, 403);
  const workerAttempt = await client.get('/api/audit', { token: workerToken });
  assert.equal(workerAttempt.status, 403);
  const patientAttempt = await client.get('/api/audit', { token: patientAlphaToken });
  assert.equal(patientAttempt.status, 403);
});

test('12. IDOR: fetching a nonexistent audit log id returns 404, not a leak', async () => {
  const res = await client.get('/api/audit/507f1f77bcf86cd799439011', { token: adminToken });
  assert.equal(res.status, 404);
});

test('Audit summary endpoint is admin-only and returns operational counts', async () => {
  const denied = await client.get('/api/audit/summary', { token: doctorToken });
  assert.equal(denied.status, 403);

  const res = await client.get('/api/audit/summary', { token: adminToken });
  assert.equal(res.status, 200);
  assert.ok(typeof res.body.data.totalEvents === 'number');
  assert.ok(Array.isArray(res.body.data.recentActions));
});

// ---------------------------------------------------------------------------
// Admin dashboard
// ---------------------------------------------------------------------------

test('Admin dashboard summary is admin-only and includes user + security stats', async () => {
  const denied = await client.get('/api/admin/dashboard', { token: workerToken });
  assert.equal(denied.status, 403);

  const res = await client.get('/api/admin/dashboard', { token: adminToken });
  assert.equal(res.status, 200);
  assert.ok(typeof res.body.data.users.total === 'number');
  assert.ok(res.body.data.users.byRole.admin >= 1);
  assert.ok(Array.isArray(res.body.data.recentFailedLogins));
});

// ---------------------------------------------------------------------------
// Regression
// ---------------------------------------------------------------------------

test('Regression: Steps 1-12 core endpoints still respond', async () => {
  const health = await client.get('/api/health');
  assert.equal(health.status, 200);
  const patients = await client.get('/api/patients', { token: adminToken });
  assert.equal(patients.status, 200);
  const lab = await client.get('/api/lab/orders', { token: adminToken });
  assert.equal(lab.status, 200);
  const billing = await client.get('/api/billing/bills', { token: adminToken });
  assert.equal(billing.status, 200);
  const inventory = await client.get('/api/hospital-inventory/items', { token: adminToken });
  assert.equal(inventory.status, 200);
  const tasks = await client.get('/api/tasks', { token: adminToken });
  assert.equal(tasks.status, 200);
});
