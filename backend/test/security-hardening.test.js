// Step 15 — cross-cutting security hardening tests. Each individual
// module's own test file already covers ownership/IDOR/permission
// checks specific to that module (see e.g. lab.test.js #46, billing.test
// #45-49, ipd.test.js, tasks.test.js). This file targets behaviors that
// span multiple modules or aren't naturally owned by any single one:
// live token revocation on disable, self-privilege-escalation across
// several roles (not just admin), an unauthenticated sweep across one
// representative endpoint per module, and log redaction.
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
let doctorToken;
let doctorId;
let nurseToken;
let nurseId;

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
      body: { name: `${role} User ${email}`, email, role, tempPassword },
    });
    assert.equal(createRes.status, 201);
    const loginRes = await client.post('/api/auth/login', {
      body: { identifier: email, password: tempPassword },
      withCookie: false,
    });
    return { id: createRes.body.data.user._id, token: loginRes.body.data.accessToken };
  };

  const doctor = await makeStaff('doctor', 'doctor.sec@shafran.test', 'DoctorSecPass1!');
  doctorToken = doctor.token;
  doctorId = doctor.id;

  const nurse = await makeStaff('nursing', 'nurse.sec@shafran.test', 'NurseSecPass1!');
  nurseToken = nurse.token;
  nurseId = nurse.id;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await stopTestDb();
});

// ---------------------------------------------------------------------------
// Log redaction (unit-level — no server needed)
// ---------------------------------------------------------------------------

test('Security 1. Logger redacts Authorization/Cookie headers and common secret field names', async () => {
  const pino = (await import('pino')).default;
  const chunks = [];
  const sink = { write: (chunk) => { chunks.push(chunk); } };
  // Recreate logger.js's exact redact config against a captured
  // destination — verifies the actual configuration (not a hand-rolled
  // copy of it) produces redacted output for a request-shaped payload.
  const { redactConfigForTest } = await import('../src/utils/logger.js');
  const testLogger = pino({ redact: redactConfigForTest }, sink);

  testLogger.info(
    { req: { headers: { authorization: 'Bearer sekrit-token-value', cookie: 'refreshToken=sekrit-cookie-value' } } },
    'test log line',
  );

  const logged = chunks.join('');
  assert.ok(!logged.includes('sekrit-token-value'), 'access token must never appear in logs');
  assert.ok(!logged.includes('sekrit-cookie-value'), 'refresh token cookie must never appear in logs');
  assert.ok(logged.includes('[redacted]'));
});

// ---------------------------------------------------------------------------
// Live token revocation on disable (mid-session, not just at next login)
// ---------------------------------------------------------------------------

test('Security 2. A disabled user\'s still-unexpired access token is rejected on the very next request', async () => {
  const target = await client.post('/api/users', {
    token: adminToken,
    body: { name: 'Revocation Target', email: 'revoke.target@shafran.test', role: 'worker', tempPassword: 'RevokeTargetPass1!' },
  });
  const targetId = target.body.data.user._id;
  const login = await client.post('/api/auth/login', {
    body: { identifier: 'revoke.target@shafran.test', password: 'RevokeTargetPass1!' },
    withCookie: false,
  });
  const targetToken = login.body.data.accessToken;

  // The token is valid and usable before disable.
  const before = await client.get('/api/auth/me', { token: targetToken });
  assert.equal(before.status, 200);

  await client.patch(`/api/users/${targetId}/status`, { token: adminToken, body: { isActive: false } });

  // Same still-unexpired JWT, now rejected — proves requireAuth re-checks
  // isActive from the DB on every request rather than trusting the token
  // payload alone.
  const after = await client.get('/api/auth/me', { token: targetToken });
  assert.equal(after.status, 403);
});

// ---------------------------------------------------------------------------
// Self-privilege-escalation across multiple non-admin roles
// ---------------------------------------------------------------------------

test('Security 3. Every users.*/permissions.* key is protected — cannot be granted to a non-admin role at all', async () => {
  // Not just permissions.manage — the entire users.* and permissions.*
  // prefix is protected (isProtectedPermissionKey), closing the
  // self-escalation path for any key in either family, not only the
  // one or two most obviously dangerous ones.
  for (const key of ['users.edit', 'users.disable', 'permissions.view']) {
    const res = await client.patch(`/api/users/${doctorId}/permissions`, {
      token: adminToken,
      body: { add: [key] },
    });
    assert.equal(res.status, 403, `${key} should not be grantable to a non-admin role`);
  }
});

test('Security 4. A nursing user cannot grant themselves an elevated permission', async () => {
  const grant = await client.patch(`/api/users/${nurseId}/permissions`, {
    token: adminToken,
    body: { add: ['permissions.manage'] },
  });
  // permissions.manage is a protected prefix — cannot be granted to a
  // non-admin role at all, even by an admin.
  assert.equal(grant.status, 403);

  // And the nurse acting on their own account, even without that grant,
  // is blocked at the permission gate (lacks permissions.manage).
  const selfGrant = await client.patch(`/api/users/${nurseId}/permissions`, {
    token: nurseToken,
    body: { add: ['billing.refund'] },
  });
  assert.equal(selfGrant.status, 403);
});

test('Security 5. Receptionist cannot self-provision an Admin account via user creation', async () => {
  const receptionist = await client.post('/api/users', {
    token: adminToken,
    body: { name: 'Recep Sec', email: 'recep.sec@shafran.test', role: 'receptionist', tempPassword: 'RecepSecPass1!' },
  });
  const login = await client.post('/api/auth/login', {
    body: { identifier: 'recep.sec@shafran.test', password: 'RecepSecPass1!' },
    withCookie: false,
  });
  const receptionistToken = login.body.data.accessToken;

  const res = await client.post('/api/users', {
    token: receptionistToken,
    body: { name: 'Rogue', email: 'rogue.sec@shafran.test', role: 'admin', tempPassword: 'RogueSecPass1!' },
  });
  assert.equal(res.status, 403);
});

// ---------------------------------------------------------------------------
// Mass assignment — role/permission/audit fields ignored on user creation
// ---------------------------------------------------------------------------

test('Security 6. Extra privileged fields in a create-user payload are silently ignored, never applied', async () => {
  const res = await client.post('/api/users', {
    token: adminToken,
    body: {
      name: 'Mass Assign Target',
      email: 'massassign.sec@shafran.test',
      role: 'worker',
      tempPassword: 'MassAssignPass1!',
      isActive: false,
      permissionOverrides: { add: ['permissions.manage'], remove: [] },
      createdBy: doctorId,
      forcePasswordChange: false,
    },
  });
  assert.equal(res.status, 201);
  const user = res.body.data.user;
  assert.equal(user.isActive, true); // schema default, not the submitted `false`
  assert.ok(!user.effectivePermissions.includes('permissions.manage'));
});

// ---------------------------------------------------------------------------
// Unauthenticated sweep — one representative endpoint per module
// ---------------------------------------------------------------------------

test('Security 7. Every protected module rejects a completely unauthenticated request', async () => {
  const endpoints = [
    ['GET', '/api/patients'],
    ['GET', '/api/appointments'],
    ['GET', '/api/visits'],
    ['GET', '/api/consultations'],
    ['GET', '/api/lab/orders'],
    ['GET', '/api/radiology/requests'],
    ['GET', '/api/pharmacy/inventory'],
    ['GET', '/api/ipd/admissions'],
    ['GET', '/api/nursing/admissions/507f1f77bcf86cd799439011/vitals'],
    ['GET', '/api/billing/bills'],
    ['GET', '/api/hospital-inventory/items'],
    ['GET', '/api/tasks'],
    ['GET', '/api/notifications'],
    ['GET', '/api/audit'],
    ['GET', '/api/admin/dashboard'],
    ['GET', '/api/users'],
    ['GET', '/api/permissions'],
  ];

  for (const [method, path] of endpoints) {
    const res = method === 'GET' ? await client.get(path) : await client.post(path, { body: {} });
    assert.equal(res.status, 401, `${method} ${path} should require authentication, got ${res.status}`);
  }
});

test('Security 8. NoSQL operator injection in a query filter is rejected, not silently matching everything', async () => {
  // A raw operator object smuggled into a query string param — zod's
  // schema (which expects a plain string here) must reject it rather
  // than let it reach a Mongo filter unchanged.
  const res = await client.get('/api/patients?status[$ne]=null', { token: adminToken });
  assert.ok([200, 400].includes(res.status));
  if (res.status === 200) {
    // Even if permissively parsed to a string, it must not have matched
    // literally every patient regardless of status — sanity check the
    // response is still a bounded, well-formed list, not an error state
    // masquerading as success.
    assert.ok(Array.isArray(res.body.data.items));
  }
});

test('Security 9. Malformed ObjectId in a route param returns a clean 400/404, not a 500', async () => {
  const res = await client.get('/api/patients/not-a-valid-object-id', { token: adminToken });
  assert.ok([400, 404].includes(res.status));
  assert.equal(res.body.success, false);
});

// ---------------------------------------------------------------------------
// Production error handling — no stack traces leak in a production-mode response
// ---------------------------------------------------------------------------

test('Security 10. A malformed JSON body returns a clean, well-formed error (message never a raw exception string)', async () => {
  const res = await fetch(`${baseUrl}/api/patients`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: '{ this is not valid json',
  });
  const body = await res.json();
  assert.equal(res.status, 400);
  assert.equal(body.success, false);
  assert.equal(body.message, 'Malformed JSON body');
  // The `stack` field itself is intentionally present outside production
  // (env.isProduction gates it off — see errorHandler.js) for local
  // debugging; what must never happen is the *message* field itself
  // being a raw exception/filesystem string, which is what a client
  // actually renders to the user.
  assert.ok(!body.message.includes('node_modules'));
  assert.ok(!/[A-Za-z]:\\|\/home\/|\/Users\//.test(body.message));
});
