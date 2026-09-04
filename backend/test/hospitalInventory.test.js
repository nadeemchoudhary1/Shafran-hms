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
let nurseToken;
let receptionistToken;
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

  const nurse = await makeStaff('nursing', 'nurse.inv@shafran.test', 'NurseInvTempPass1!');
  nurseToken = nurse.token;

  const receptionist = await makeStaff('receptionist', 'reception.inv@shafran.test', 'ReceptionInvTempPass1!');
  receptionistToken = receptionist.token;

  const regAlpha = await client.post('/api/auth/register-patient', {
    body: {
      patientForm: { name: 'Inventory Portal Alpha', gender: 'Male', phone: '+992707100001', email: 'inv.alpha@example.test' },
      accountForm: { password: 'PortalAlphaPass1!' },
    },
    withCookie: false,
  });
  const loginAlpha = await client.post('/api/auth/login', {
    body: { identifier: 'inv.alpha@example.test', password: 'PortalAlphaPass1!' },
    withCookie: false,
  });
  patientAlphaToken = loginAlpha.body.data.accessToken;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await stopTestDb();
});

// ---------------------------------------------------------------------------
// 1-2. Create + duplicate asset code / serial number
// ---------------------------------------------------------------------------

let bedItemId;
let assetItemId;

test('1. Authorized user (admin) can create a hospital inventory item', async () => {
  const res = await client.post('/api/hospital-inventory/items', {
    token: adminToken,
    body: { itemName: 'Test Hospital Bed', itemType: 'Furniture', category: 'Ward Furniture', quantity: 10, location: 'Ward A', department: 'Ward' },
  });
  assert.equal(res.status, 201);
  const item = res.body.data.item;
  bedItemId = item._id;
  assert.match(item.itemCode, /^SH-INV-/);
  assert.equal(item.quantity, 10);
  assert.equal(item.availableQuantity, 10);
  assert.equal(item.status, 'Available');
});

test('18. Unauthorized user (receptionist) cannot create an item', async () => {
  const res = await client.post('/api/hospital-inventory/items', {
    token: receptionistToken,
    body: { itemName: 'Denied Item', quantity: 1 },
  });
  assert.equal(res.status, 403);
});

test('2. Duplicate serial number is rejected', async () => {
  const first = await client.post('/api/hospital-inventory/items', {
    token: adminToken,
    body: { itemName: 'Asset A', itemType: 'Asset', serialNumber: 'SN-DUPLICATE-001', quantity: 1 },
  });
  assert.equal(first.status, 201);
  assetItemId = first.body.data.item._id;

  const dup = await client.post('/api/hospital-inventory/items', {
    token: adminToken,
    body: { itemName: 'Asset B', itemType: 'Asset', serialNumber: 'SN-DUPLICATE-001', quantity: 1 },
  });
  assert.equal(dup.status, 409);
});

test('Item code is server-generated and cannot be spoofed by the client', async () => {
  const res = await client.post('/api/hospital-inventory/items', {
    token: adminToken,
    body: { itemName: 'Spoof Attempt', quantity: 1, itemCode: 'SH-INV-HACKED' },
  });
  assert.equal(res.status, 201);
  assert.notEqual(res.body.data.item.itemCode, 'SH-INV-HACKED');
});

// ---------------------------------------------------------------------------
// 3-5. Stock in / out / negative stock prevention
// ---------------------------------------------------------------------------

test('3. Stock-in increases quantity and availableQuantity', async () => {
  const res = await client.post(`/api/hospital-inventory/items/${bedItemId}/stock-in`, {
    token: nurseToken,
    body: { quantity: 5, reason: 'Demo restock' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.item.quantity, 15);
  assert.equal(res.body.data.item.availableQuantity, 15);
});

test('4. Stock-out decreases quantity and availableQuantity', async () => {
  const res = await client.post(`/api/hospital-inventory/items/${bedItemId}/stock-out`, {
    token: nurseToken,
    body: { quantity: 3, reason: 'Demo consumption' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.item.quantity, 12);
  assert.equal(res.body.data.item.availableQuantity, 12);
});

test('5. Stock-out beyond available quantity is rejected (no negative stock)', async () => {
  const res = await client.post(`/api/hospital-inventory/items/${bedItemId}/stock-out`, {
    token: nurseToken,
    body: { quantity: 9999, reason: 'Should fail' },
  });
  assert.equal(res.status, 400);
  const check = await client.get(`/api/hospital-inventory/items/${bedItemId}`, { token: adminToken });
  assert.equal(check.body.data.item.availableQuantity, 12);
});

test('18b. Unauthorized user (receptionist) cannot stock-in/out', async () => {
  const res = await client.post(`/api/hospital-inventory/items/${bedItemId}/stock-in`, {
    token: receptionistToken,
    body: { quantity: 1 },
  });
  assert.equal(res.status, 403);
});

// ---------------------------------------------------------------------------
// 6-8. Assign / transfer / return
// ---------------------------------------------------------------------------

test('6. Assign moves units from available to assigned', async () => {
  const res = await client.post(`/api/hospital-inventory/items/${bedItemId}/assign`, {
    token: nurseToken,
    body: { quantity: 4, toLocation: 'ICU', toDepartment: 'IPD', reason: 'Demo assignment' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.item.assignedQuantity, 4);
  assert.equal(res.body.data.item.availableQuantity, 8);
  assert.equal(res.body.data.item.location, 'ICU');
});

test('Assign beyond available quantity is rejected', async () => {
  const res = await client.post(`/api/hospital-inventory/items/${bedItemId}/assign`, {
    token: nurseToken,
    body: { quantity: 9999 },
  });
  assert.equal(res.status, 400);
});

test('7. Transfer updates location/department without changing quantities', async () => {
  const before = await client.get(`/api/hospital-inventory/items/${bedItemId}`, { token: adminToken });
  const res = await client.post(`/api/hospital-inventory/items/${bedItemId}/transfer`, {
    token: nurseToken,
    body: { toLocation: 'General Ward B', toDepartment: 'Ward', reason: 'Demo transfer' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.item.location, 'General Ward B');
  assert.equal(res.body.data.item.quantity, before.body.data.item.quantity);
});

test('8. Return moves units from assigned back to available', async () => {
  const res = await client.post(`/api/hospital-inventory/items/${bedItemId}/return`, {
    token: nurseToken,
    body: { quantity: 2, reason: 'Demo return' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.item.assignedQuantity, 2);
  assert.equal(res.body.data.item.availableQuantity, 10);
});

// ---------------------------------------------------------------------------
// 9-12. Damage / maintenance / maintenance-return / retire
// ---------------------------------------------------------------------------

test('9. Damage moves units to damagedQuantity (requires hospital_inventory.manage)', async () => {
  const denied = await client.post(`/api/hospital-inventory/items/${bedItemId}/damage`, {
    token: nurseToken,
    body: { quantity: 1, reason: 'Demo damage' },
  });
  assert.equal(denied.status, 403);

  const res = await client.post(`/api/hospital-inventory/items/${bedItemId}/damage`, {
    token: adminToken,
    body: { quantity: 1, reason: 'Demo damage' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.item.damagedQuantity, 1);
  assert.equal(res.body.data.item.availableQuantity, 9);
});

test('10. Maintenance moves units to maintenanceQuantity', async () => {
  const res = await client.post(`/api/hospital-inventory/items/${bedItemId}/maintenance`, {
    token: adminToken,
    body: { quantity: 2, reason: 'Demo maintenance' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.item.maintenanceQuantity, 2);
  assert.equal(res.body.data.item.availableQuantity, 7);
});

test('11. Maintenance return (Repaired) moves units back to available', async () => {
  const res = await client.post(`/api/hospital-inventory/items/${bedItemId}/maintenance-return`, {
    token: adminToken,
    body: { quantity: 2, outcome: 'Repaired', reason: 'Demo repair complete' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.item.maintenanceQuantity, 0);
  assert.equal(res.body.data.item.availableQuantity, 9);
});

test('12. Retirement moves units to retiredQuantity and a fully-retired single asset locks further movement', async () => {
  const single = await client.post('/api/hospital-inventory/items', {
    token: adminToken,
    body: { itemName: 'Single Asset To Retire', itemType: 'Asset', quantity: 1 },
  });
  const singleId = single.body.data.item._id;

  const retire = await client.post(`/api/hospital-inventory/items/${singleId}/retire`, {
    token: adminToken,
    body: { quantity: 1, reason: 'End of life' },
  });
  assert.equal(retire.status, 200);
  assert.equal(retire.body.data.item.retiredQuantity, 1);
  assert.equal(retire.body.data.item.status, 'Retired');
});

test('13. Invalid state transition (assign a fully-retired item) is rejected', async () => {
  const single = await client.post('/api/hospital-inventory/items', {
    token: adminToken,
    body: { itemName: 'Single Asset Retired Again', itemType: 'Asset', quantity: 1 },
  });
  const singleId = single.body.data.item._id;
  await client.post(`/api/hospital-inventory/items/${singleId}/retire`, {
    token: adminToken,
    body: { quantity: 1, reason: 'Retiring for test' },
  });

  const res = await client.post(`/api/hospital-inventory/items/${singleId}/assign`, {
    token: nurseToken,
    body: { quantity: 1 },
  });
  assert.equal(res.status, 409);
});

// ---------------------------------------------------------------------------
// 14-17. Transaction history / pagination / search / low-stock
// ---------------------------------------------------------------------------

test('14. Every operation created a corresponding transaction record', async () => {
  const res = await client.get(`/api/hospital-inventory/transactions?itemId=${bedItemId}`, { token: adminToken });
  assert.equal(res.status, 200);
  const types = res.body.data.items.map((t) => t.transactionType);
  for (const expected of ['STOCK_IN', 'STOCK_OUT', 'ASSIGN', 'TRANSFER', 'RETURN', 'DAMAGE', 'MAINTENANCE', 'MAINTENANCE_RETURN']) {
    assert.ok(types.includes(expected), `expected a ${expected} transaction`);
  }
});

test('15. Pagination works on item list', async () => {
  for (let i = 0; i < 5; i += 1) {
    await client.post('/api/hospital-inventory/items', { token: adminToken, body: { itemName: `Pagination Item ${i}`, quantity: 1 } });
  }
  const page1 = await client.get('/api/hospital-inventory/items?page=1&limit=2', { token: adminToken });
  assert.equal(page1.status, 200);
  assert.equal(page1.body.data.items.length, 2);
  assert.equal(page1.body.data.limit, 2);
});

test('16. Search/filter by name and itemType works', async () => {
  const byName = await client.get('/api/hospital-inventory/items?q=Test Hospital Bed', { token: adminToken });
  assert.ok(byName.body.data.items.some((i) => i._id === bedItemId));

  const byType = await client.get('/api/hospital-inventory/items?itemType=Asset', { token: adminToken });
  assert.ok(byType.body.data.items.every((i) => i.itemType === 'Asset'));
});

test('17. Low-stock query returns items at/below minimumStock', async () => {
  const created = await client.post('/api/hospital-inventory/items', {
    token: adminToken,
    body: { itemName: 'Low Stock Consumable', itemType: 'Consumable', quantity: 5, minimumStock: 10 },
  });
  const res = await client.get('/api/hospital-inventory/items?lowStock=true', { token: adminToken });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.items.some((i) => i._id === created.body.data.item._id));
});

// ---------------------------------------------------------------------------
// 19-20. Security / concurrency
// ---------------------------------------------------------------------------

test('19. IDOR/BOLA — patient role cannot access hospital inventory at all', async () => {
  const res = await client.get('/api/hospital-inventory/items', { token: patientAlphaToken });
  assert.equal(res.status, 403);
});

test('19b. Nonexistent item id returns 404, not a 500', async () => {
  const res = await client.get('/api/hospital-inventory/items/507f1f77bcf86cd799439011', { token: adminToken });
  assert.equal(res.status, 404);
});

test('20. Concurrent stock-out cannot drive availableQuantity negative', async () => {
  const created = await client.post('/api/hospital-inventory/items', {
    token: adminToken,
    body: { itemName: 'Concurrency Test Item', quantity: 1 },
  });
  const itemId = created.body.data.item._id;

  const [r1, r2] = await Promise.all([
    client.post(`/api/hospital-inventory/items/${itemId}/stock-out`, { token: adminToken, body: { quantity: 1 } }),
    client.post(`/api/hospital-inventory/items/${itemId}/stock-out`, { token: adminToken, body: { quantity: 1 } }),
  ]);
  const statuses = [r1.status, r2.status].sort();
  assert.deepEqual(statuses, [200, 400]);

  const final = await client.get(`/api/hospital-inventory/items/${itemId}`, { token: adminToken });
  assert.equal(final.body.data.item.availableQuantity, 0);
  assert.equal(final.body.data.item.quantity, 0);
});

// ---------------------------------------------------------------------------
// 21-22. Admin access + regression
// ---------------------------------------------------------------------------

test('21. Admin can view inventory summary', async () => {
  const res = await client.get('/api/hospital-inventory/summary', { token: adminToken });
  assert.equal(res.status, 200);
  assert.ok(typeof res.body.data.totalItems === 'number');
  assert.ok(res.body.data.byStatus);
});

test('Adjustment applies a signed delta and requires hospital_inventory.adjust', async () => {
  const created = await client.post('/api/hospital-inventory/items', {
    token: adminToken,
    body: { itemName: 'Adjustment Test Item', quantity: 10 },
  });
  const itemId = created.body.data.item._id;

  const denied = await client.post(`/api/hospital-inventory/items/${itemId}/adjust`, {
    token: nurseToken,
    body: { delta: -2, reason: 'Should be denied' },
  });
  assert.equal(denied.status, 403);

  const res = await client.post(`/api/hospital-inventory/items/${itemId}/adjust`, {
    token: adminToken,
    body: { delta: -3, reason: 'Stock count correction' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.item.availableQuantity, 7);

  const overAdjust = await client.post(`/api/hospital-inventory/items/${itemId}/adjust`, {
    token: adminToken,
    body: { delta: -999, reason: 'Should fail' },
  });
  assert.equal(overAdjust.status, 409);
});

test('Pharmacy inventory (Step 8) remains entirely separate and unaffected', async () => {
  const res = await client.get('/api/pharmacy/inventory', { token: adminToken });
  assert.equal(res.status, 200);
});

test('22. Regression: Steps 1-10 core endpoints still respond', async () => {
  const health = await client.get('/api/health');
  assert.equal(health.status, 200);

  const me = await client.get('/api/auth/me', { token: adminToken });
  assert.equal(me.status, 200);

  const patients = await client.get('/api/patients', { token: adminToken });
  assert.equal(patients.status, 200);

  const visits = await client.get('/api/visits', { token: adminToken });
  assert.equal(visits.status, 200);

  const consultations = await client.get('/api/consultations', { token: adminToken });
  assert.equal(consultations.status, 200);

  const lab = await client.get('/api/lab/orders', { token: adminToken });
  assert.equal(lab.status, 200);

  const radiology = await client.get('/api/radiology/requests', { token: adminToken });
  assert.equal(radiology.status, 200);

  const pharmacy = await client.get('/api/pharmacy/inventory', { token: adminToken });
  assert.equal(pharmacy.status, 200);

  const ipd = await client.get('/api/ipd/admissions', { token: adminToken });
  assert.equal(ipd.status, 200);

  const billing = await client.get('/api/billing/bills', { token: adminToken });
  assert.equal(billing.status, 200);
});
