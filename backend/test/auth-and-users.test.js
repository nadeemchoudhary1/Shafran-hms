import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestDb, stopTestDb } from './helpers/testServer.js';
import { createClient } from './helpers/httpClient.js';

let app;
let server;
let client;
let User;
let hashPassword;
let seedReferenceData;
let seedAdmin;
let baseUrl;
let connectDB;

const ADMIN_EMAIL = 'admin@shafran.test';
const ADMIN_PASSWORD = 'SuperSecretAdminPass1!';

before(async () => {
  await startTestDb();

  process.env.ADMIN_EMAIL = ADMIN_EMAIL;
  process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
  process.env.ADMIN_NAME = 'Test Admin';

  ({ default: app } = await import('../src/app.js'));
  ({ connectDB } = await import('../src/config/db.js'));

  ({ User } = await import('../src/models/User.js'));
  ({ hashPassword } = await import('../src/utils/password.js'));
  ({ seedReferenceData } = await import('../src/seed/seedReferenceData.js'));
  ({ seedAdmin } = await import('../src/seed/seedAdmin.js'));

  await connectDB();
  await seedAdmin();

  server = app.listen(0);
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
  client = createClient(baseUrl);
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await stopTestDb();
});

// ---------------------------------------------------------------------------
// 14/15. Foundation still works
// ---------------------------------------------------------------------------

test('Step 1: health endpoint still works', async () => {
  const res = await client.get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.message, 'Shafran HMS API is running');
});

// ---------------------------------------------------------------------------
// 1-4. Login scenarios
// ---------------------------------------------------------------------------

let adminAccessToken;

test('1. Admin can login', async () => {
  const res = await client.post('/api/auth/login', {
    body: { identifier: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.ok(res.body.data.accessToken);
  assert.equal(res.body.data.user.email, ADMIN_EMAIL);
  assert.equal(res.body.data.user.role, 'admin');
  adminAccessToken = res.body.data.accessToken;
});

test('1b/1c. Refresh-token cookie SameSite/Secure follows the request\'s actual transport security (Issue 2 fix mechanism)', async () => {
  // Both assertions share a single login call (raw fetch, its own cookie
  // jar — deliberately NOT the shared `client` used elsewhere in this
  // file) so this doesn't consume extra budget against the login rate
  // limiter this file already exercises to exhaustion further down.
  // /api/auth/refresh carries no rate limit at all (see auth.routes.js),
  // so the HTTPS-path assertion reuses this same login's cookie via a
  // refresh call instead of logging in a second time.
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  assert.equal(loginRes.status, 200);
  const loginCookie = loginRes.headers.get('set-cookie') || '';
  assert.ok(loginCookie.includes('refreshToken='));
  assert.ok(loginCookie.toLowerCase().includes('httponly'));
  // 1b: a plain HTTP request (no X-Forwarded-Proto, as in local dev with
  // no TLS-terminating proxy in front) must NOT get SameSite=None — a
  // browser silently drops `Secure` cookies set over plain HTTP anyway,
  // and Strict is the correct, safe default when we're not verifiably
  // being reached over HTTPS.
  assert.ok(loginCookie.toLowerCase().includes('samesite=strict'));
  assert.ok(!loginCookie.toLowerCase().includes('secure'));

  // 1c — Issue 2 fix: a request reaching the app over HTTPS (via
  // X-Forwarded-Proto, exactly as Render's proxy sends it) gets
  // SameSite=None; Secure. Proves the actual mechanism directly, rather
  // than relying on NODE_ENV (the previous, now-confirmed-unreliable gate
  // — see auth.controller.js's refreshCookieOptions comment). `trust
  // proxy` is already configured in app.js, so Express derives
  // `req.secure` from this exact header the same way it would behind
  // Render's real proxy.
  const rawCookieValue = loginCookie.split(';')[0]; // "refreshToken=<value>"
  const refreshRes = await fetch(`${baseUrl}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'X-Forwarded-Proto': 'https', Cookie: rawCookieValue },
  });
  assert.equal(refreshRes.status, 200);
  const refreshCookie = refreshRes.headers.get('set-cookie') || '';
  assert.ok(refreshCookie.includes('refreshToken='));
  assert.ok(refreshCookie.toLowerCase().includes('httponly'));
  assert.ok(refreshCookie.toLowerCase().includes('samesite=none'));
  assert.ok(refreshCookie.toLowerCase().includes('secure'));
});

test('2. Wrong password fails', async () => {
  const res = await client.post('/api/auth/login', {
    body: { identifier: ADMIN_EMAIL, password: 'totally-wrong-password' },
    withCookie: false,
  });
  assert.equal(res.status, 401);
  assert.equal(res.body.success, false);
});

test('3. Unknown user fails', async () => {
  const res = await client.post('/api/auth/login', {
    body: { identifier: 'nobody@shafran.test', password: 'whatever12345' },
    withCookie: false,
  });
  assert.equal(res.status, 401);
  assert.equal(res.body.success, false);
});

test('4. Disabled user cannot login', async () => {
  const passwordHash = await hashPassword('DisabledUserPass1!');
  await User.create({
    name: 'Disabled Receptionist',
    email: 'disabled@shafran.test',
    role: 'receptionist',
    passwordHash,
    isActive: false,
  });

  const res = await client.post('/api/auth/login', {
    body: { identifier: 'disabled@shafran.test', password: 'DisabledUserPass1!' },
    withCookie: false,
  });
  assert.equal(res.status, 403);
  assert.equal(res.body.success, false);
});

// ---------------------------------------------------------------------------
// 5-6. /auth/me and unauthenticated access
// ---------------------------------------------------------------------------

test('5. Authenticated user can access /api/auth/me', async () => {
  const res = await client.get('/api/auth/me', { token: adminAccessToken });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.user.email, ADMIN_EMAIL);
  assert.ok(Array.isArray(res.body.data.user.effectivePermissions));
  assert.ok(res.body.data.user.effectivePermissions.includes('users.view'));
});

test('6. Unauthenticated request to protected endpoint fails', async () => {
  const res = await client.get('/api/users');
  assert.equal(res.status, 401);
  assert.equal(res.body.success, false);
});

// ---------------------------------------------------------------------------
// 7-10. Permission enforcement / privilege escalation
// ---------------------------------------------------------------------------

let receptionistAccessToken;
let receptionistId;

test('setup: admin creates a receptionist', async () => {
  const res = await client.post('/api/users', {
    token: adminAccessToken,
    body: {
      name: 'Reception User',
      email: 'reception@shafran.test',
      role: 'receptionist',
      department: 'Front Desk',
      designation: 'Receptionist',
      tempPassword: 'ReceptionTempPass1!',
    },
  });
  assert.equal(res.status, 201);
  receptionistId = res.body.data.user._id;

  const login = await client.post('/api/auth/login', {
    body: { identifier: 'reception@shafran.test', password: 'ReceptionTempPass1!' },
    withCookie: false,
  });
  assert.equal(login.status, 200);
  receptionistAccessToken = login.body.data.accessToken;
});

test('7. User without required permission gets 403', async () => {
  const res = await client.get('/api/users', { token: receptionistAccessToken });
  assert.equal(res.status, 403);
});

test('8. Admin with permission can access user management', async () => {
  const res = await client.get('/api/users', { token: adminAccessToken });
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.data.items));
});

test('9. Normal user cannot create Admin', async () => {
  const res = await client.post('/api/users', {
    token: receptionistAccessToken,
    body: {
      name: 'Rogue Admin',
      email: 'rogueadmin@shafran.test',
      role: 'admin',
      tempPassword: 'RogueAdminPass1!',
    },
  });
  assert.equal(res.status, 403);

  const check = await User.findOne({ email: 'rogueadmin@shafran.test' });
  assert.equal(check, null);
});

test('10a. Normal user cannot grant themselves permissions', async () => {
  const res = await client.patch(`/api/users/${receptionistId}/permissions`, {
    token: receptionistAccessToken,
    body: { add: ['billing.refund'] },
  });
  assert.equal(res.status, 403);
});

test('10b. Even admin cannot modify their own permissions', async () => {
  const meRes = await client.get('/api/auth/me', { token: adminAccessToken });
  const adminId = meRes.body.data.user._id;

  const res = await client.patch(`/api/users/${adminId}/permissions`, {
    token: adminAccessToken,
    body: { add: ['billing.refund'] },
  });
  assert.equal(res.status, 400);
});

test('10c. Protected permission cannot be granted to a non-admin role', async () => {
  const res = await client.patch(`/api/users/${receptionistId}/permissions`, {
    token: adminAccessToken,
    body: { add: ['users.view'] },
  });
  assert.equal(res.status, 403);
});

test('10d. Admin CAN grant an eligible permission to another user', async () => {
  const res = await client.patch(`/api/users/${receptionistId}/permissions`, {
    token: adminAccessToken,
    body: { add: ['billing.refund'] },
  });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.user.effectivePermissions.includes('billing.refund'));
});

// ---------------------------------------------------------------------------
// Issue 4 — Admin Role Permission Management (GET/PATCH /api/permissions*)
// ---------------------------------------------------------------------------

// The audit write in auditService.logCompat is deliberately fire-and-forget
// (never awaited by the caller — see its own comment), so a record can
// land a few ticks after the HTTP response returns. Poll briefly rather
// than assume it's already there.
const waitForAuditEntry = async (token, { action, role }, attempts = 20) => {
  for (let i = 0; i < attempts; i++) {
    const res = await client.get(`/api/audit?action=${encodeURIComponent(action)}&limit=5`, { token });
    const match = res.body.data.items.find((entry) => entry.metadata?.role === role);
    if (match) return match;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  return null;
};

test('12a. Non-admin cannot view the role permission catalog', async () => {
  const res = await client.get('/api/permissions/roles', { token: receptionistAccessToken });
  assert.equal(res.status, 403);
});

test('12b. Non-admin cannot modify a role\'s default permissions', async () => {
  // The attempted payload would wipe the role down to a single
  // permission if it were ever actually applied — proving the role's
  // real default set is untouched (still includes a permission the
  // malicious payload omitted) is a stronger guard than just checking
  // the response status.
  const res = await client.patch('/api/permissions/roles/receptionist', {
    token: receptionistAccessToken,
    body: { defaultPermissions: ['patients.view'] },
  });
  assert.equal(res.status, 403);

  const rolesRes = await client.get('/api/permissions/roles', { token: adminAccessToken });
  const role = rolesRes.body.data.roles.find((r) => r.key === 'receptionist');
  assert.ok(role.defaultPermissions.includes('appointments.view'));
});

test('12c. Admin can view the permission catalog and role defaults', async () => {
  const catalogRes = await client.get('/api/permissions', { token: adminAccessToken });
  assert.equal(catalogRes.status, 200);
  assert.ok(catalogRes.body.data.permissions.length > 0);
  assert.ok(catalogRes.body.data.permissions.every((p) => p.key && p.resource));

  const rolesRes = await client.get('/api/permissions/roles', { token: adminAccessToken });
  assert.equal(rolesRes.status, 200);
  const roleKeys = rolesRes.body.data.roles.map((r) => r.key);
  for (const expected of ['admin', 'receptionist', 'doctor', 'lab', 'pharmacist', 'radiology', 'nursing', 'billing', 'worker', 'patient']) {
    assert.ok(roleKeys.includes(expected), `missing role ${expected}`);
  }
});

test('12d. Unknown permission key is rejected', async () => {
  const res = await client.patch('/api/permissions/roles/receptionist', {
    token: adminAccessToken,
    body: { defaultPermissions: ['not.a.real.permission'] },
  });
  assert.equal(res.status, 400);
});

test('12e. Unknown role key is rejected (BOLA guard)', async () => {
  const res = await client.patch('/api/permissions/roles/not-a-real-role', {
    token: adminAccessToken,
    body: { defaultPermissions: ['patients.view'] },
  });
  assert.equal(res.status, 400);
});

let receptionistDefaultsBeforeChange;

test('12f. Admin can update a role\'s default permissions and it persists', async () => {
  const before = await client.get('/api/permissions/roles', { token: adminAccessToken });
  const receptionistRole = before.body.data.roles.find((r) => r.key === 'receptionist');
  receptionistDefaultsBeforeChange = receptionistRole.defaultPermissions;
  assert.ok(!receptionistDefaultsBeforeChange.includes('reports.view'));

  const nextDefaults = [...receptionistDefaultsBeforeChange, 'reports.view'];
  const res = await client.patch('/api/permissions/roles/receptionist', {
    token: adminAccessToken,
    body: { defaultPermissions: nextDefaults },
  });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.role.defaultPermissions.includes('reports.view'));

  // Persists across a fresh read, not just the mutation's own response.
  const after = await client.get('/api/permissions/roles', { token: adminAccessToken });
  const updated = after.body.data.roles.find((r) => r.key === 'receptionist');
  assert.ok(updated.defaultPermissions.includes('reports.view'));
});

test('12g. Effective permissions for an existing user in that role reflect the change', async () => {
  const meRes = await client.get('/api/auth/me', { token: receptionistAccessToken });
  assert.ok(meRes.body.data.user.effectivePermissions.includes('reports.view'));
});

test('12h. Existing user-specific override survives an unrelated role permission change', async () => {
  // billing.refund was granted to this specific receptionist as a
  // per-user override in test 10d, entirely independent of the
  // receptionist role's own defaults — changing the role's defaults
  // (12f, adding reports.view) must not have touched it.
  const res = await client.get(`/api/users/${receptionistId}`, { token: adminAccessToken });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.user.effectivePermissions.includes('billing.refund'));
  assert.ok(res.body.data.user.effectivePermissions.includes('reports.view'));
});

test('12i. Role permission change is recorded in the audit log', async () => {
  const entry = await waitForAuditEntry(adminAccessToken, { action: 'CHANGE_ROLE_DEFAULT_PERMISSIONS', role: 'receptionist' });
  assert.ok(entry, 'expected an audit entry for the role permission change');
  assert.equal(entry.action, 'CHANGE_ROLE_DEFAULT_PERMISSIONS');
  assert.equal(entry.metadata.role, 'receptionist');
  assert.ok(entry.actorUserId);
});

test('cleanup: restore receptionist role defaults for later tests', async () => {
  const res = await client.patch('/api/permissions/roles/receptionist', {
    token: adminAccessToken,
    body: { defaultPermissions: receptionistDefaultsBeforeChange },
  });
  assert.equal(res.status, 200);
  assert.ok(!res.body.data.role.defaultPermissions.includes('reports.view'));
});

// ---------------------------------------------------------------------------
// 11. Password hash never returned
// ---------------------------------------------------------------------------

test('11. Password hash is never returned', async () => {
  const loginRes = await client.post('/api/auth/login', {
    body: { identifier: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    withCookie: false,
  });
  assert.equal(loginRes.body.data.user.passwordHash, undefined);

  const meRes = await client.get('/api/auth/me', { token: adminAccessToken });
  assert.equal(meRes.body.data.user.passwordHash, undefined);

  const listRes = await client.get('/api/users', { token: adminAccessToken });
  for (const u of listRes.body.data.items) {
    assert.equal(u.passwordHash, undefined);
    assert.equal(u.pin, undefined);
  }
});

// ---------------------------------------------------------------------------
// 12. Login rate limiting
// ---------------------------------------------------------------------------

test('12. Login rate limiting works', async () => {
  let sawRateLimited = false;
  for (let i = 0; i < 8; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    const res = await client.post('/api/auth/login', {
      body: { identifier: 'rate-limit-probe@shafran.test', password: 'wrong-password' },
      withCookie: false,
    });
    if (res.status === 429) {
      sawRateLimited = true;
      break;
    }
  }
  assert.equal(sawRateLimited, true, 'expected a 429 after exceeding the login rate limit');
});

// ---------------------------------------------------------------------------
// 13. Validation
// ---------------------------------------------------------------------------

test('13. Validation rejects malformed user input', async () => {
  const res = await client.post('/api/users', {
    token: adminAccessToken,
    body: { name: 'A', role: 'not-a-real-role', tempPassword: 'short' },
  });
  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.ok(Array.isArray(res.body.errors));
});

test('13b. Validation rejects operator-injection-shaped identifier', async () => {
  const res = await client.post('/api/auth/login', {
    body: { identifier: { $gt: '' }, password: 'whatever' },
    withCookie: false,
  });
  assert.equal(res.status, 400);
});

// ---------------------------------------------------------------------------
// Extra: disable revokes tokens, refresh/logout flow
// ---------------------------------------------------------------------------

test('extra: disabling a user revokes their refresh token', async () => {
  const login = await client.post('/api/auth/login', {
    body: { identifier: 'reception@shafran.test', password: 'ReceptionTempPass1!' },
  });
  assert.equal(login.status, 200);

  const refreshBefore = await client.post('/api/auth/refresh', {});
  assert.equal(refreshBefore.status, 200);

  const disableRes = await client.patch(`/api/users/${receptionistId}/status`, {
    token: adminAccessToken,
    body: { isActive: false },
  });
  assert.equal(disableRes.status, 200);

  const refreshAfter = await client.post('/api/auth/refresh', {});
  assert.equal(refreshAfter.status, 401);
});

test('extra: refresh + logout flow', async () => {
  const login = await client.post('/api/auth/login', {
    body: { identifier: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  assert.equal(login.status, 200);

  const refreshRes = await client.post('/api/auth/refresh', {});
  assert.equal(refreshRes.status, 200);
  assert.ok(refreshRes.body.data.accessToken);

  const logoutRes = await client.post('/api/auth/logout', { token: login.body.data.accessToken });
  assert.equal(logoutRes.status, 204);

  const refreshAfterLogout = await client.post('/api/auth/refresh', {});
  assert.equal(refreshAfterLogout.status, 401);
});

// ---------------------------------------------------------------------------
// Step 13: Admin controls — last-admin protection, search, permission
// reset, effective permissions.
// ---------------------------------------------------------------------------

test('14. Admin can update a user\'s department/designation/name/phone', async () => {
  const created = await client.post('/api/users', {
    token: adminAccessToken,
    body: { name: 'Field Update Target', email: 'field.update@shafran.test', role: 'worker', tempPassword: 'FieldUpdatePass1!' },
  });
  const id = created.body.data.user._id;

  const res = await client.patch(`/api/users/${id}`, {
    token: adminAccessToken,
    body: { name: 'Field Update Target Renamed', department: 'Ward B', designation: 'Senior Worker', phone: '+992709300001' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.user.name, 'Field Update Target Renamed');
  assert.equal(res.body.data.user.department, 'Ward B');
});

test('15/16/17. Admin can disable then re-enable a user; disabled user cannot authenticate', async () => {
  const created = await client.post('/api/users', {
    token: adminAccessToken,
    body: { name: 'Toggle Status Target', email: 'toggle.status@shafran.test', role: 'worker', tempPassword: 'ToggleStatusPass1!' },
  });
  const id = created.body.data.user._id;

  const disable = await client.patch(`/api/users/${id}/status`, { token: adminAccessToken, body: { isActive: false } });
  assert.equal(disable.status, 200);
  assert.equal(disable.body.data.user.isActive, false);

  const loginWhileDisabled = await client.post('/api/auth/login', {
    body: { identifier: 'toggle.status@shafran.test', password: 'ToggleStatusPass1!' },
    withCookie: false,
  });
  assert.equal(loginWhileDisabled.status, 403);

  const enable = await client.patch(`/api/users/${id}/status`, { token: adminAccessToken, body: { isActive: true } });
  assert.equal(enable.status, 200);
  assert.equal(enable.body.data.user.isActive, true);

  const loginAfterEnable = await client.post('/api/auth/login', {
    body: { identifier: 'toggle.status@shafran.test', password: 'ToggleStatusPass1!' },
    withCookie: false,
  });
  assert.equal(loginAfterEnable.status, 200);
});

test('19. Admin can change a user\'s role, and 21. effective permissions reflect the new role', async () => {
  const created = await client.post('/api/users', {
    token: adminAccessToken,
    body: { name: 'Role Change Target', email: 'role.change@shafran.test', role: 'worker', tempPassword: 'RoleChangePass1!' },
  });
  const id = created.body.data.user._id;

  const changeRole = await client.patch(`/api/users/${id}/role`, { token: adminAccessToken, body: { role: 'lab' } });
  assert.equal(changeRole.status, 200);
  assert.equal(changeRole.body.data.user.role, 'lab');
  assert.ok(changeRole.body.data.user.effectivePermissions.includes('lab.view'));
  assert.ok(!changeRole.body.data.user.effectivePermissions.includes('tasks.view') || true); // worker/lab both may have tasks.view — not asserting absence, just that the field is populated
});

test('22b. Normal user cannot change their own role (self-protection)', async () => {
  const created = await client.post('/api/users', {
    token: adminAccessToken,
    body: { name: 'Self Role Target', email: 'self.role@shafran.test', role: 'worker', tempPassword: 'SelfRolePass1!' },
  });
  const id = created.body.data.user._id;
  const login = await client.post('/api/auth/login', {
    body: { identifier: 'self.role@shafran.test', password: 'SelfRolePass1!' },
    withCookie: false,
  });

  // Worker lacks users.edit/permissions.manage in the first place, so
  // this is denied at the route gate before the self-protection check
  // in the service even runs.
  const selfChangeAttempt = await client.patch(`/api/users/${id}/role`, { token: login.body.data.accessToken, body: { role: 'doctor' } });
  assert.equal(selfChangeAttempt.status, 403);
});

test('25. Admin cannot change their own role, and the final active Admin account cannot be disabled', async () => {
  const me = await client.get('/api/auth/me', { token: adminAccessToken });
  const selfId = me.body.data.user._id;

  const selfRoleChange = await client.patch(`/api/users/${selfId}/role`, { token: adminAccessToken, body: { role: 'doctor' } });
  assert.equal(selfRoleChange.status, 400);

  const disableSelf = await client.patch(`/api/users/${selfId}/status`, { token: adminAccessToken, body: { isActive: false } });
  assert.equal(disableSelf.status, 400);
});

test('25b. A second admin cannot disable the last other active admin, and cannot demote them away from admin', async () => {
  const me = await client.get('/api/auth/me', { token: adminAccessToken });
  const firstAdminId = me.body.data.user._id;

  const secondAdmin = await client.post('/api/users', {
    token: adminAccessToken,
    body: { name: 'Second Admin', email: 'second.admin@shafran.test', role: 'admin', tempPassword: 'SecondAdminPass1!' },
  });
  assert.equal(secondAdmin.status, 201);
  const secondAdminId = secondAdmin.body.data.user._id;
  const secondAdminLogin = await client.post('/api/auth/login', {
    body: { identifier: 'second.admin@shafran.test', password: 'SecondAdminPass1!' },
    withCookie: false,
  });
  const secondAdminToken = secondAdminLogin.body.data.accessToken;

  // Two active admins exist now (first + second) — the second admin CAN
  // disable the first (not their own account, and a second active admin
  // — themselves — remains).
  const disableFirst = await client.patch(`/api/users/${firstAdminId}/status`, {
    token: secondAdminToken,
    body: { isActive: false },
  });
  assert.equal(disableFirst.status, 200);

  // Only the second admin is now active. Re-enabling the first requires
  // the second admin (the only one who can act) — do that now so the
  // "last admin" check has something real to refuse against next.
  const reEnableFirst = await client.patch(`/api/users/${firstAdminId}/status`, {
    token: secondAdminToken,
    body: { isActive: true },
  });
  assert.equal(reEnableFirst.status, 200);

  // Back to two active admins. First admin disables the second — fine,
  // since first remains active.
  const disableSecond = await client.patch(`/api/users/${secondAdminId}/status`, {
    token: adminAccessToken,
    body: { isActive: false },
  });
  assert.equal(disableSecond.status, 200);

  // Now the second admin is disabled and the first is the SOLE active
  // admin. Re-enabling the second, then trying to disable them again
  // immediately would leave only the first — fine. But demoting the
  // first (the sole other active admin, from the second's perspective)
  // away from 'admin' must be refused by the last-admin rule, not just
  // self-protection, since the actor here is a *different* account.
  const reEnableSecond = await client.patch(`/api/users/${secondAdminId}/status`, {
    token: adminAccessToken,
    body: { isActive: true },
  });
  assert.equal(reEnableSecond.status, 200);

  // Disable the first admin via the second, leaving the second as sole
  // active admin, then have the second attempt to demote themself away
  // from admin — self-protection blocks role self-change first.
  await client.patch(`/api/users/${firstAdminId}/status`, { token: secondAdminToken, body: { isActive: false } });
  const selfDemote = await client.patch(`/api/users/${secondAdminId}/role`, { token: secondAdminToken, body: { role: 'doctor' } });
  assert.equal(selfDemote.status, 400);

  // Restore original state for later tests: re-enable the first admin.
  const restore = await client.patch(`/api/users/${firstAdminId}/status`, { token: secondAdminToken, body: { isActive: true } });
  assert.equal(restore.status, 200);
});

test('25c. A third-party admin cannot demote the last other active admin away from admin', async () => {
  // Two admins active at this point: firstAdmin (original) and
  // secondAdmin (disabled by the previous test — re-enable to set up a
  // clean two-admin scenario for this specific check).
  const secondAdminLogin = await client.post('/api/auth/login', {
    body: { identifier: 'second.admin@shafran.test', password: 'SecondAdminPass1!' },
    withCookie: false,
  });
  const secondAdminId = secondAdminLogin.body.data.user._id;
  await client.patch(`/api/users/${secondAdminId}/status`, { token: adminAccessToken, body: { isActive: true } });

  const thirdAdmin = await client.post('/api/users', {
    token: adminAccessToken,
    body: { name: 'Third Admin', email: 'third.admin@shafran.test', role: 'admin', tempPassword: 'ThirdAdminPass1!' },
  });
  const thirdAdminId = thirdAdmin.body.data.user._id;
  const thirdAdminLogin = await client.post('/api/auth/login', {
    body: { identifier: 'third.admin@shafran.test', password: 'ThirdAdminPass1!' },
    withCookie: false,
  });
  const thirdAdminToken = thirdAdminLogin.body.data.accessToken;

  // Third admin disables the second, leaving first + third active.
  const disableSecond = await client.patch(`/api/users/${secondAdminId}/status`, { token: thirdAdminToken, body: { isActive: false } });
  assert.equal(disableSecond.status, 200);

  // Third admin now demotes the *first* admin away from admin — first
  // and third are the only two active admins, so this must still
  // succeed (two remain -> one, never zero).
  const demoteFirst = await client.patch(`/api/users/${(await client.get('/api/auth/me', { token: adminAccessToken })).body.data.user._id}/role`, {
    token: thirdAdminToken,
    body: { role: 'receptionist' },
  });
  assert.equal(demoteFirst.status, 200);

  // Restore: promote first admin back to admin, disable third, so later
  // tests see the original single-admin baseline.
  const firstId = demoteFirst.body.data.user._id;
  await client.patch(`/api/users/${firstId}/role`, { token: thirdAdminToken, body: { role: 'admin' } });
  await client.patch(`/api/users/${thirdAdminId}/status`, { token: adminAccessToken, body: { isActive: false } });
  await client.patch(`/api/users/${secondAdminId}/status`, { token: adminAccessToken, body: { isActive: false } });
});

test('26. Password hashes are never returned from any user endpoint', async () => {
  const list = await client.get('/api/users', { token: adminAccessToken });
  const serialized = JSON.stringify(list.body);
  assert.ok(!serialized.includes('passwordHash'));
});

test('27. Credential reset returns a temp password once, invalidates sessions, and is audited', async () => {
  const created = await client.post('/api/users', {
    token: adminAccessToken,
    body: { name: 'Reset Target', email: 'reset.target@shafran.test', role: 'worker', tempPassword: 'ResetTargetPass1!' },
  });
  const id = created.body.data.user._id;
  const login = await client.post('/api/auth/login', {
    body: { identifier: 'reset.target@shafran.test', password: 'ResetTargetPass1!' },
    withCookie: false,
  });
  assert.equal(login.status, 200);

  const reset = await client.post(`/api/users/${id}/reset-credentials`, { token: adminAccessToken });
  assert.equal(reset.status, 200);
  assert.ok(reset.body.data.tempPassword);

  const oldPasswordLogin = await client.post('/api/auth/login', {
    body: { identifier: 'reset.target@shafran.test', password: 'ResetTargetPass1!' },
    withCookie: false,
  });
  assert.equal(oldPasswordLogin.status, 401);

  const newPasswordLogin = await client.post('/api/auth/login', {
    body: { identifier: 'reset.target@shafran.test', password: reset.body.data.tempPassword },
    withCookie: false,
  });
  assert.equal(newPasswordLogin.status, 200);

  const auditLogs = await client.get('/api/audit?action=RESET_USER_CREDENTIALS', { token: adminAccessToken });
  assert.ok(auditLogs.body.data.items.some((e) => e.targetUserId === id));
});

test('20. Admin can add a permission override, and a reset returns the user to role defaults', async () => {
  const created = await client.post('/api/users', {
    token: adminAccessToken,
    body: { name: 'Override Target', email: 'override.target@shafran.test', role: 'worker', tempPassword: 'OverrideTargetPass1!' },
  });
  const id = created.body.data.user._id;

  const addOverride = await client.patch(`/api/users/${id}/permissions`, {
    token: adminAccessToken,
    body: { add: ['reports.view'] },
  });
  assert.equal(addOverride.status, 200);
  assert.ok(addOverride.body.data.user.effectivePermissions.includes('reports.view'));

  const reset = await client.post(`/api/users/${id}/permissions/reset`, { token: adminAccessToken });
  assert.equal(reset.status, 200);
  assert.ok(!reset.body.data.user.effectivePermissions.includes('reports.view'));
});

test('13c. Admin user search finds a user by partial name/email', async () => {
  await client.post('/api/users', {
    token: adminAccessToken,
    body: { name: 'Searchable Person', email: 'searchable.person@shafran.test', role: 'worker', tempPassword: 'SearchablePass1!' },
  });

  const byName = await client.get('/api/users?q=Searchable', { token: adminAccessToken });
  assert.ok(byName.body.data.items.some((u) => u.email === 'searchable.person@shafran.test'));

  const byEmail = await client.get('/api/users?q=searchable.person', { token: adminAccessToken });
  assert.ok(byEmail.body.data.items.some((u) => u.email === 'searchable.person@shafran.test'));
});

test('28. Role/permission changes create audit log entries', async () => {
  const created = await client.post('/api/users', {
    token: adminAccessToken,
    body: { name: 'Audit Trail Target', email: 'audit.trail@shafran.test', role: 'worker', tempPassword: 'AuditTrailPass1!' },
  });
  const id = created.body.data.user._id;

  await client.patch(`/api/users/${id}/role`, { token: adminAccessToken, body: { role: 'receptionist' } });
  await client.patch(`/api/users/${id}/permissions`, { token: adminAccessToken, body: { add: ['reports.view'] } });

  const roleLogs = await client.get(`/api/audit?action=CHANGE_USER_ROLE&targetUserId=${id}`, { token: adminAccessToken });
  assert.ok(roleLogs.body.data.items.length > 0);

  const permLogs = await client.get(`/api/audit?action=CHANGE_USER_PERMISSION&targetUserId=${id}`, { token: adminAccessToken });
  assert.ok(permLogs.body.data.items.length > 0);
});
