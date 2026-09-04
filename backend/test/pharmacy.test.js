import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestDb, stopTestDb } from './helpers/testServer.js';
import { createClient } from './helpers/httpClient.js';

let app;
let server;
let client;
let connectDB;
let seedAdmin;
let Prescription;
let PharmacyBatch;
let Medicine;
let PharmacyInventoryTransaction;
let baseUrl;

const ADMIN_EMAIL = 'admin@shafran.test';
const ADMIN_PASSWORD = 'SuperSecretAdminPass1!';

let adminToken;
let receptionistToken;
let workerToken;
let billingToken;
let doctorAToken;
let doctorAId;
let pharmacistToken;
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

const openConsultation = async (token, visitId) => {
  const res = await client.post('/api/consultations', { token, body: { visitId, chiefComplaint: 'Pharmacy test consultation' } });
  assert.equal(res.status, 201);
  return res.body.data.consultation._id;
};

before(async () => {
  await startTestDb();

  process.env.ADMIN_EMAIL = ADMIN_EMAIL;
  process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
  process.env.ADMIN_NAME = 'Test Admin';
  process.env.PHARMACY_NEAR_EXPIRY_DAYS = '90';

  ({ default: app } = await import('../src/app.js'));
  ({ connectDB } = await import('../src/config/db.js'));
  ({ seedAdmin } = await import('../src/seed/seedAdmin.js'));
  ({ Prescription } = await import('../src/models/Prescription.js'));
  ({ PharmacyBatch } = await import('../src/models/PharmacyBatch.js'));
  ({ Medicine } = await import('../src/models/Medicine.js'));
  ({ PharmacyInventoryTransaction } = await import('../src/models/PharmacyInventoryTransaction.js'));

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
    const createRes = await client.post('/api/users', { token: adminToken, body: { name: `${role} User`, email, role, tempPassword } });
    assert.equal(createRes.status, 201);
    const loginRes = await client.post('/api/auth/login', { body: { identifier: email, password: tempPassword }, withCookie: false });
    return { id: createRes.body.data.user._id, token: loginRes.body.data.accessToken };
  };

  receptionistToken = (await makeStaff('receptionist', 'reception@shafran.test', 'ReceptionTempPass1!')).token;
  workerToken = (await makeStaff('worker', 'worker@shafran.test', 'WorkerTempPass1!')).token;
  billingToken = (await makeStaff('billing', 'billing@shafran.test', 'BillingTempPass1!')).token;

  const doctorA = await makeStaff('doctor', 'doctor.a@shafran.test', 'DoctorATempPass1!');
  doctorAToken = doctorA.token;
  doctorAId = doctorA.id;

  pharmacistToken = (await makeStaff('pharmacist', 'pharmacist@shafran.test', 'PharmacistTempPass1!')).token;

  const patientOneRes = await client.post('/api/patients', { token: adminToken, body: { name: 'Patient One', gender: 'Male', phone: '+992706000001' } });
  patientOneId = patientOneRes.body.data.patient._id;

  const patientTwoRes = await client.post('/api/patients', { token: adminToken, body: { name: 'Patient Two', gender: 'Female', phone: '+992706000002' } });
  patientTwoId = patientTwoRes.body.data.patient._id;

  const regAlpha = await client.post('/api/auth/register-patient', {
    body: { patientForm: { name: 'Portal Alpha', gender: 'Male', phone: '+992706100001', email: 'pharm.alpha@example.test' }, accountForm: { password: 'PortalAlphaPass1!' } },
    withCookie: false,
  });
  patientAlphaId = regAlpha.body.data.patient._id;
  const loginAlpha = await client.post('/api/auth/login', { body: { identifier: 'pharm.alpha@example.test', password: 'PortalAlphaPass1!' }, withCookie: false });
  patientAlphaToken = loginAlpha.body.data.accessToken;

  const regBravo = await client.post('/api/auth/register-patient', {
    body: { patientForm: { name: 'Portal Bravo', gender: 'Female', phone: '+992706100002', email: 'pharm.bravo@example.test' }, accountForm: { password: 'PortalBravoPass1!' } },
    withCookie: false,
  });
  const loginBravo = await client.post('/api/auth/login', { body: { identifier: 'pharm.bravo@example.test', password: 'PortalBravoPass1!' }, withCookie: false });
  patientBravoToken = loginBravo.body.data.accessToken;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await stopTestDb();
});

// ---------------------------------------------------------------------------
// 50-56. Foundation from Steps 1-7 still works
// ---------------------------------------------------------------------------

test('50. Step 1 health endpoint still works', async () => { assert.equal((await client.get('/api/health')).status, 200); });
test('51. Step 2 authentication still works', async () => { assert.equal((await client.get('/api/auth/me', { token: adminToken })).status, 200); });
test('52. Step 3 patient APIs still work', async () => { assert.equal((await client.get(`/api/patients/${patientOneId}`, { token: adminToken })).status, 200); });
test('53. Step 4 appointment/visit APIs still work', async () => { assert.equal((await client.get('/api/appointments', { token: receptionistToken })).status, 200); });
test('54. Step 5 consultation APIs still work', async () => { assert.equal((await client.get('/api/consultations', { token: doctorAToken })).status, 200); });
test('55. Step 6 laboratory APIs still work', async () => { assert.equal((await client.get('/api/lab/orders', { token: doctorAToken })).status, 200); });
test('56. Step 7 radiology APIs still work', async () => { assert.equal((await client.get('/api/radiology/requests', { token: doctorAToken })).status, 200); });

// ---------------------------------------------------------------------------
// 10-20. Inventory: medicines, batches, stock-in, statuses
// ---------------------------------------------------------------------------

let paracetamolId;
let amoxicillinId;

test('10. Authorized pharmacist can add medicine', async () => {
  const res = await client.post('/api/pharmacy/medicines', {
    token: pharmacistToken,
    body: { name: 'Paracetamol', genericName: 'Paracetamol', dosageForm: 'Tablet', strength: '500mg', unit: 'tablet', minStock: 20 },
  });
  assert.equal(res.status, 201);
  paracetamolId = res.body.data.medicine._id;

  const amox = await client.post('/api/pharmacy/medicines', {
    token: pharmacistToken,
    body: { name: 'Amoxicillin', genericName: 'Amoxicillin', dosageForm: 'Capsule', strength: '250mg', unit: 'capsule', minStock: 10 },
  });
  assert.equal(amox.status, 201);
  amoxicillinId = amox.body.data.medicine._id;
});

test('11-14. Stock-in creates a batch, increases quantity, and records a transaction', async () => {
  const res = await client.post('/api/pharmacy/stock/in', {
    token: pharmacistToken,
    body: {
      medicineId: paracetamolId,
      batchNumber: 'PARA-A',
      expiryDate: dateNDaysFromNow(400),
      supplier: 'Test Supplier',
      purchasePrice: 0.5,
      issuePrice: 1,
      quantity: 100,
    },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.batch.remainingQuantity, 100);
  assert.equal(res.body.data.transaction.transactionType, 'STOCK_IN');
  assert.equal(res.body.data.transaction.previousStock, 0);
  assert.equal(res.body.data.transaction.newStock, 100);

  const medicine = await Medicine.findById(paracetamolId);
  assert.equal(medicine.totalQuantity, 100);
});

test('15. Topping up an existing batch increases quantity rather than duplicating it', async () => {
  const res = await client.post('/api/pharmacy/stock/in', {
    token: pharmacistToken,
    body: {
      medicineId: paracetamolId,
      batchNumber: 'PARA-A',
      expiryDate: dateNDaysFromNow(400),
      supplier: 'Test Supplier',
      purchasePrice: 0.5,
      issuePrice: 1,
      quantity: 50,
    },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.batch.remainingQuantity, 150);

  const batches = await PharmacyBatch.find({ medicineId: paracetamolId, batchNumber: 'PARA-A' });
  assert.equal(batches.length, 1, 'expected exactly one batch document, not a duplicate');
});

test('16. Expired stock is detected', async () => {
  await client.post('/api/pharmacy/stock/in', {
    token: pharmacistToken,
    body: {
      medicineId: paracetamolId,
      batchNumber: 'PARA-EXPIRED',
      expiryDate: dateNDaysFromNow(-10),
      purchasePrice: 0.5,
      issuePrice: 1,
      quantity: 20,
    },
  });
  const res = await client.get('/api/pharmacy/inventory?status=Expired', { token: pharmacistToken });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.items.some((b) => b.batchNumber === 'PARA-EXPIRED'));
});

test('17. Near-expiry stock is detected', async () => {
  await client.post('/api/pharmacy/stock/in', {
    token: pharmacistToken,
    body: {
      medicineId: paracetamolId,
      batchNumber: 'PARA-NEAREXP',
      expiryDate: dateNDaysFromNow(30),
      purchasePrice: 0.5,
      issuePrice: 1,
      quantity: 20,
    },
  });
  const res = await client.get('/api/pharmacy/inventory?status=Near Expiry', { token: pharmacistToken });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.items.some((b) => b.batchNumber === 'PARA-NEAREXP'));
});

test('18. Low-stock status works', async () => {
  const res = await client.post('/api/pharmacy/stock/in', {
    token: pharmacistToken,
    body: {
      medicineId: amoxicillinId,
      batchNumber: 'AMOX-LOW',
      expiryDate: dateNDaysFromNow(400),
      purchasePrice: 1,
      issuePrice: 2,
      quantity: 5, // below minStock of 10
    },
  });
  assert.equal(res.status, 201);
  const listRes = await client.get('/api/pharmacy/inventory?status=Low Stock', { token: pharmacistToken });
  assert.ok(listRes.body.data.items.some((b) => b.batchNumber === 'AMOX-LOW'));
});

test('19. Negative stock is impossible via adjustment', async () => {
  const batch = await PharmacyBatch.findOne({ medicineId: amoxicillinId, batchNumber: 'AMOX-LOW' });
  const res = await client.patch('/api/pharmacy/inventory/adjust', {
    token: pharmacistToken,
    body: { batchId: String(batch._id), quantity: -999, reason: 'Attempting to over-deduct stock' },
  });
  assert.equal(res.status, 409);

  const unchanged = await PharmacyBatch.findById(batch._id);
  assert.equal(unchanged.remainingQuantity, batch.remainingQuantity);
});

test('20. Unauthorized stock adjustment fails', async () => {
  const batch = await PharmacyBatch.findOne({ medicineId: paracetamolId, batchNumber: 'PARA-A' });
  const res = await client.patch('/api/pharmacy/inventory/adjust', {
    token: doctorAToken,
    body: { batchId: String(batch._id), quantity: -1, reason: 'Doctor should not be able to do this' },
  });
  assert.equal(res.status, 403);
});

// ---------------------------------------------------------------------------
// 1-9. Prescriptions
// ---------------------------------------------------------------------------

let visitOneId;
let consultationOneId;
let prescriptionOneId;

test('1. Authorized doctor can create prescription', async () => {
  visitOneId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 1, '10:00');
  consultationOneId = await openConsultation(doctorAToken, visitOneId);

  const res = await client.post('/api/pharmacy/prescriptions', {
    token: doctorAToken,
    body: {
      visitId: visitOneId,
      consultationId: consultationOneId,
      items: [{ medicineId: paracetamolId, dosage: '1 tablet', frequency: 'Every 8h', route: 'Oral', duration: '5 days', quantity: 15 }],
      instructions: 'Take after meals',
    },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.prescription.status, 'Draft');
  assert.equal(res.body.data.prescription.doctorId, doctorAId);
  assert.equal(res.body.data.prescription.items[0].name, 'Paracetamol');
  prescriptionOneId = res.body.data.prescription._id;
});

test('2. Unauthorized user cannot create prescription', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 2, '09:00');
  const consultationId = await openConsultation(doctorAToken, visitId);
  const res = await client.post('/api/pharmacy/prescriptions', {
    token: workerToken,
    body: { visitId, consultationId, items: [{ medicineId: paracetamolId, quantity: 5 }] },
  });
  assert.equal(res.status, 403);
});

test('3-4. Prescription must reference a valid, existing visit', async () => {
  const res = await client.post('/api/pharmacy/prescriptions', {
    token: doctorAToken,
    body: { visitId: '000000000000000000000000', consultationId: consultationOneId, items: [{ medicineId: paracetamolId, quantity: 5 }] },
  });
  assert.equal(res.status, 404);
});

test('5. Patient/visit mismatch fails', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 3, '10:00');
  const consultationId = await openConsultation(doctorAToken, visitId);
  const res = await client.post('/api/pharmacy/prescriptions', {
    token: doctorAToken,
    body: { visitId, patientId: patientTwoId, consultationId, items: [{ medicineId: paracetamolId, quantity: 5 }] },
  });
  assert.equal(res.status, 400);
});

test('6. Doctor cannot create prescription for a visit assigned to another doctor', async () => {
  const doctorB = await client.post('/api/users', { token: adminToken, body: { name: 'Doctor B', email: 'doctor.b@shafran.test', role: 'doctor', tempPassword: 'DoctorBTempPass1!' } });
  const doctorBLogin = await client.post('/api/auth/login', { body: { identifier: 'doctor.b@shafran.test', password: 'DoctorBTempPass1!' }, withCookie: false });
  const doctorBToken = doctorBLogin.body.data.accessToken;

  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 4, '10:00');
  const consultationId = await openConsultation(doctorAToken, visitId);
  const res = await client.post('/api/pharmacy/prescriptions', {
    token: doctorBToken,
    body: { visitId, consultationId, items: [{ medicineId: paracetamolId, quantity: 5 }] },
  });
  assert.equal(res.status, 403);
});

test('7. Prescription can be finalized', async () => {
  const res = await client.patch(`/api/pharmacy/prescriptions/${prescriptionOneId}/finalize`, { token: doctorAToken });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.prescription.status, 'Finalized');
  assert.ok(res.body.data.prescription.finalizedAt);
});

test('8. Finalized prescription cannot be silently modified', async () => {
  const res = await client.patch(`/api/pharmacy/prescriptions/${prescriptionOneId}`, {
    token: doctorAToken,
    body: { instructions: 'Trying to silently rewrite the prescription' },
  });
  assert.equal(res.status, 409);

  const check = await Prescription.findById(prescriptionOneId);
  assert.notEqual(check.instructions, 'Trying to silently rewrite the prescription');
});

test('9. Cancelled prescription cannot be dispensed', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 5, '10:00');
  const consultationId = await openConsultation(doctorAToken, visitId);
  const create = await client.post('/api/pharmacy/prescriptions', {
    token: doctorAToken,
    body: { visitId, consultationId, items: [{ medicineId: paracetamolId, quantity: 5 }] },
  });
  await client.patch(`/api/pharmacy/prescriptions/${create.body.data.prescription._id}/finalize`, { token: doctorAToken });
  await Prescription.updateOne({ _id: create.body.data.prescription._id }, { status: 'Cancelled' });

  const res = await client.post('/api/pharmacy/issues', {
    token: pharmacistToken,
    body: { prescriptionId: create.body.data.prescription._id, items: [{ medicineId: paracetamolId, quantity: 1 }] },
  });
  assert.equal(res.status, 409);
});

// ---------------------------------------------------------------------------
// 21-35. Dispensing
// ---------------------------------------------------------------------------

test('21. Pharmacist can view finalized prescription', async () => {
  const res = await client.get(`/api/pharmacy/prescriptions/${prescriptionOneId}`, { token: pharmacistToken });
  assert.equal(res.status, 200);
});

test('22-25. Pharmacist can issue medicine; batch/medicine stock decreases; transaction recorded', async () => {
  // FEFO means the actually-consumed batch is whichever active batch
  // expires soonest at this point (PARA-NEAREXP, from test 17, expires
  // well before PARA-A) — assert on the aggregate across all Paracetamol
  // batches rather than assuming a specific one.
  const batchesBefore = await PharmacyBatch.find({ medicineId: paracetamolId });
  const totalBefore = batchesBefore.reduce((sum, b) => sum + b.remainingQuantity, 0);
  const medicineBefore = await Medicine.findById(paracetamolId);

  const res = await client.post('/api/pharmacy/issues', {
    token: pharmacistToken,
    body: { prescriptionId: prescriptionOneId, items: [{ medicineId: paracetamolId, quantity: 15 }] },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.issue.totalQuantity, 15);
  const meRes = await client.get('/api/auth/me', { token: pharmacistToken });
  assert.equal(res.body.data.issue.pharmacistId, meRes.body.data.user._id);

  const batchesAfter = await PharmacyBatch.find({ medicineId: paracetamolId });
  const totalAfter = batchesAfter.reduce((sum, b) => sum + b.remainingQuantity, 0);
  assert.equal(totalAfter, totalBefore - 15);

  const medicineAfter = await Medicine.findById(paracetamolId);
  assert.equal(medicineAfter.totalQuantity, medicineBefore.totalQuantity - 15);

  const txns = await PharmacyInventoryTransaction.find({ issueId: res.body.data.issue._id });
  assert.ok(txns.length > 0);
  assert.equal(txns[0].transactionType, 'MEDICINE_ISSUE');
  assert.equal(txns[0].quantity, -15);
});

test('26. Prescription status updates correctly (fully dispensed)', async () => {
  const prescription = await Prescription.findById(prescriptionOneId);
  assert.equal(prescription.status, 'Dispensed');
  assert.equal(prescription.items[0].dispensedQuantity, 15);
});

test('27. Issued quantity cannot exceed prescribed quantity', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 6, '10:00');
  const consultationId = await openConsultation(doctorAToken, visitId);
  const create = await client.post('/api/pharmacy/prescriptions', {
    token: doctorAToken,
    body: { visitId, consultationId, items: [{ medicineId: paracetamolId, quantity: 5 }] },
  });
  await client.patch(`/api/pharmacy/prescriptions/${create.body.data.prescription._id}/finalize`, { token: doctorAToken });

  const res = await client.post('/api/pharmacy/issues', {
    token: pharmacistToken,
    body: { prescriptionId: create.body.data.prescription._id, items: [{ medicineId: paracetamolId, quantity: 100 }] },
  });
  assert.equal(res.status, 400);
});

test('28. Insufficient total stock results in 409 (nothing to issue)', async () => {
  // Amoxicillin has only ~5 units left (from the low-stock batch, minus
  // nothing issued yet) — request far more than exists anywhere.
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 7, '10:00');
  const consultationId = await openConsultation(doctorAToken, visitId);
  const create = await client.post('/api/pharmacy/prescriptions', {
    token: doctorAToken,
    body: { visitId, consultationId, items: [{ medicineId: amoxicillinId, quantity: 500 }] },
  });
  await client.patch(`/api/pharmacy/prescriptions/${create.body.data.prescription._id}/finalize`, { token: doctorAToken });

  // Drain remaining amoxicillin stock to zero first via adjustment.
  const remaining = await PharmacyBatch.findOne({ medicineId: amoxicillinId, batchNumber: 'AMOX-LOW' });
  if (remaining.remainingQuantity > 0) {
    await client.patch('/api/pharmacy/inventory/adjust', {
      token: pharmacistToken,
      body: { batchId: String(remaining._id), quantity: -remaining.remainingQuantity, reason: 'Draining for test 28' },
    });
  }

  const res = await client.post('/api/pharmacy/issues', {
    token: pharmacistToken,
    body: { prescriptionId: create.body.data.prescription._id, items: [{ medicineId: amoxicillinId, quantity: 500 }] },
  });
  assert.equal(res.status, 409);
});

test('29. Expired batch cannot be issued', async () => {
  // All Paracetamol demand should be met from PARA-A/PARA-NEAREXP, never
  // PARA-EXPIRED, even though it has stock.
  const expiredBefore = await PharmacyBatch.findOne({ medicineId: paracetamolId, batchNumber: 'PARA-EXPIRED' });

  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 8, '10:00');
  const consultationId = await openConsultation(doctorAToken, visitId);
  const create = await client.post('/api/pharmacy/prescriptions', {
    token: doctorAToken,
    body: { visitId, consultationId, items: [{ medicineId: paracetamolId, quantity: 2 }] },
  });
  await client.patch(`/api/pharmacy/prescriptions/${create.body.data.prescription._id}/finalize`, { token: doctorAToken });
  await client.post('/api/pharmacy/issues', {
    token: pharmacistToken,
    body: { prescriptionId: create.body.data.prescription._id, items: [{ medicineId: paracetamolId, quantity: 2 }] },
  });

  const expiredAfter = await PharmacyBatch.findOne({ medicineId: paracetamolId, batchNumber: 'PARA-EXPIRED' });
  assert.equal(expiredAfter.remainingQuantity, expiredBefore.remainingQuantity, 'expired batch must never be touched');
});

test('30. Inactive batch cannot be issued', async () => {
  // Deactivate the near-expiry batch, drain everything else, confirm it's skipped.
  const nearExpiry = await PharmacyBatch.findOne({ medicineId: paracetamolId, batchNumber: 'PARA-NEAREXP' });
  await client.patch(`/api/pharmacy/batches/${nearExpiry._id}`, { token: pharmacistToken, body: { status: 'Inactive' } });

  const before = await PharmacyBatch.findById(nearExpiry._id);
  assert.equal(before.status, 'Inactive');

  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 9, '10:00');
  const consultationId = await openConsultation(doctorAToken, visitId);
  const create = await client.post('/api/pharmacy/prescriptions', {
    token: doctorAToken,
    body: { visitId, consultationId, items: [{ medicineId: paracetamolId, quantity: 1000 }] }, // more than any active batch has
  });
  await client.patch(`/api/pharmacy/prescriptions/${create.body.data.prescription._id}/finalize`, { token: doctorAToken });
  await client.post('/api/pharmacy/issues', {
    token: pharmacistToken,
    body: { prescriptionId: create.body.data.prescription._id, items: [{ medicineId: paracetamolId, quantity: 1000 }] },
  });

  const after = await PharmacyBatch.findById(nearExpiry._id);
  assert.equal(after.remainingQuantity, before.remainingQuantity, 'inactive batch must never be touched');
});

test('31-33. FEFO ordering, partial dispensing, and multi-batch dispensing', async () => {
  // Fresh medicine with two batches of different expiry to isolate FEFO
  // behaviour from the shared Paracetamol stock used by earlier tests.
  const med = await client.post('/api/pharmacy/medicines', {
    token: pharmacistToken,
    body: { name: 'FefoTestMed', unit: 'tablet', minStock: 5 },
  });
  const medicineId = med.body.data.medicine._id;

  await client.post('/api/pharmacy/stock/in', {
    token: pharmacistToken,
    body: { medicineId, batchNumber: 'FEFO-LATE', expiryDate: dateNDaysFromNow(500), purchasePrice: 1, issuePrice: 2, quantity: 20 },
  });
  await client.post('/api/pharmacy/stock/in', {
    token: pharmacistToken,
    body: { medicineId, batchNumber: 'FEFO-EARLY', expiryDate: dateNDaysFromNow(100), purchasePrice: 1, issuePrice: 2, quantity: 6 },
  });

  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 10, '10:00');
  const consultationId = await openConsultation(doctorAToken, visitId);
  const create = await client.post('/api/pharmacy/prescriptions', {
    token: doctorAToken,
    body: { visitId, consultationId, items: [{ medicineId, quantity: 10 }] },
  });
  await client.patch(`/api/pharmacy/prescriptions/${create.body.data.prescription._id}/finalize`, { token: doctorAToken });

  // Requesting 10 should drain FEFO-EARLY (6, expires sooner) first, then
  // pull 4 more from FEFO-LATE — a single line spanning two batches.
  const res = await client.post('/api/pharmacy/issues', {
    token: pharmacistToken,
    body: { prescriptionId: create.body.data.prescription._id, items: [{ medicineId, quantity: 10 }] },
  });
  assert.equal(res.status, 201);
  const batchesUsed = res.body.data.issue.items.map((i) => i.batchNumber).sort();
  assert.deepEqual(batchesUsed, ['FEFO-EARLY', 'FEFO-LATE'], 'expected FEFO to consume the earlier-expiring batch first, then spill into the later one');

  const earlyBatch = await PharmacyBatch.findOne({ medicineId, batchNumber: 'FEFO-EARLY' });
  const lateBatch = await PharmacyBatch.findOne({ medicineId, batchNumber: 'FEFO-LATE' });
  assert.equal(earlyBatch.remainingQuantity, 0);
  assert.equal(lateBatch.remainingQuantity, 16);

  // Partial dispensing: request more than remains anywhere (16 available, ask more via a second line).
  const visit2Id = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 11, '10:00');
  const consultation2Id = await openConsultation(doctorAToken, visit2Id);
  const create2 = await client.post('/api/pharmacy/prescriptions', {
    token: doctorAToken,
    body: {
      visitId: visit2Id,
      consultationId: consultation2Id,
      items: [{ medicineId, quantity: 30 }],
    },
  });
  await client.patch(`/api/pharmacy/prescriptions/${create2.body.data.prescription._id}/finalize`, { token: doctorAToken });
  const partial = await client.post('/api/pharmacy/issues', {
    token: pharmacistToken,
    body: { prescriptionId: create2.body.data.prescription._id, items: [{ medicineId, quantity: 30 }] },
  });
  assert.equal(partial.status, 201);
  assert.equal(partial.body.data.issue.totalQuantity, 16); // everything that was left

  const prescription2 = await Prescription.findById(create2.body.data.prescription._id);
  assert.equal(prescription2.status, 'Partially Dispensed');
  assert.equal(prescription2.items[0].dispensedQuantity, 16);
});

test('34. Concurrent dispensing cannot produce negative stock', async () => {
  const med = await client.post('/api/pharmacy/medicines', { token: pharmacistToken, body: { name: 'ConcurrentMed', unit: 'tablet' } });
  const medicineId = med.body.data.medicine._id;
  await client.post('/api/pharmacy/stock/in', {
    token: pharmacistToken,
    body: { medicineId, batchNumber: 'CONC-A', expiryDate: dateNDaysFromNow(400), purchasePrice: 1, issuePrice: 2, quantity: 10 },
  });

  const prescriptionIds = [];
  for (let i = 0; i < 3; i += 1) {
    const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 13 + i, '10:00');
    const consultationId = await openConsultation(doctorAToken, visitId);
    // eslint-disable-next-line no-await-in-loop
    const create = await client.post('/api/pharmacy/prescriptions', {
      token: doctorAToken,
      body: { visitId, consultationId, items: [{ medicineId, quantity: 10 }] },
    });
    // eslint-disable-next-line no-await-in-loop
    await client.patch(`/api/pharmacy/prescriptions/${create.body.data.prescription._id}/finalize`, { token: doctorAToken });
    prescriptionIds.push(create.body.data.prescription._id);
  }

  // Three concurrent attempts to issue 10 units each against 10 total stock.
  const results = await Promise.all(
    prescriptionIds.map((prescriptionId) =>
      client.post('/api/pharmacy/issues', { token: pharmacistToken, body: { prescriptionId, items: [{ medicineId, quantity: 10 }] } }),
    ),
  );

  const totalIssued = results
    .filter((r) => r.status === 201)
    .reduce((sum, r) => sum + r.body.data.issue.totalQuantity, 0);
  assert.equal(totalIssued, 10, 'total issued across all concurrent requests must never exceed available stock');

  const batch = await PharmacyBatch.findOne({ medicineId, batchNumber: 'CONC-A' });
  assert.equal(batch.remainingQuantity, 0);
  assert.ok(batch.remainingQuantity >= 0);
});

test('35. An invalid line rejects the whole request before consuming any stock', async () => {
  // A fresh, still-dispensable (Finalized, nothing issued yet)
  // prescription — prescriptionOneId is already fully Dispensed by this
  // point in the suite, which would fail for the unrelated reason of
  // "not dispensable" (409) rather than the "unknown line" (400) this
  // test targets.
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 23, '10:00');
  const consultationId = await openConsultation(doctorAToken, visitId);
  const create = await client.post('/api/pharmacy/prescriptions', {
    token: doctorAToken,
    body: { visitId, consultationId, items: [{ medicineId: paracetamolId, quantity: 5 }] },
  });
  await client.patch(`/api/pharmacy/prescriptions/${create.body.data.prescription._id}/finalize`, { token: doctorAToken });

  const before = await PharmacyBatch.findOne({ medicineId: paracetamolId, batchNumber: 'PARA-A' });

  const res = await client.post('/api/pharmacy/issues', {
    token: pharmacistToken,
    body: { prescriptionId: create.body.data.prescription._id, items: [{ medicineId: amoxicillinId, quantity: 1 }] }, // not part of this (Paracetamol-only) prescription
  });
  assert.equal(res.status, 400);

  const after = await PharmacyBatch.findOne({ medicineId: paracetamolId, batchNumber: 'PARA-A' });
  assert.equal(after.remainingQuantity, before.remainingQuantity);
});

// ---------------------------------------------------------------------------
// 36-49. Security
// ---------------------------------------------------------------------------

let alphaPrescriptionId;

test('setup: finalized+dispensed prescription for a self-registered patient', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientAlphaId, doctorAId, 20, '10:00');
  const consultationId = await openConsultation(doctorAToken, visitId);
  const create = await client.post('/api/pharmacy/prescriptions', {
    token: doctorAToken,
    body: { visitId, consultationId, items: [{ medicineId: paracetamolId, quantity: 2 }] },
  });
  alphaPrescriptionId = create.body.data.prescription._id;
  await client.patch(`/api/pharmacy/prescriptions/${alphaPrescriptionId}/finalize`, { token: doctorAToken });
});

test('36. Patient can view only own prescription', async () => {
  const res = await client.get(`/api/pharmacy/prescriptions/${alphaPrescriptionId}`, { token: patientAlphaToken });
  assert.equal(res.status, 200);
});

test('37. Patient cannot view another patient prescription', async () => {
  const res = await client.get(`/api/pharmacy/prescriptions/${alphaPrescriptionId}`, { token: patientBravoToken });
  assert.equal(res.status, 404);
});

test('38. Patient cannot issue medicine', async () => {
  const res = await client.post('/api/pharmacy/issues', {
    token: patientAlphaToken,
    body: { prescriptionId: alphaPrescriptionId, items: [{ medicineId: paracetamolId, quantity: 1 }] },
  });
  assert.equal(res.status, 403);
});

test('39. Pharmacist cannot modify a doctor prescription', async () => {
  const res = await client.patch(`/api/pharmacy/prescriptions/${alphaPrescriptionId}`, {
    token: pharmacistToken,
    body: { instructions: 'Pharmacist trying to edit clinical instructions' },
  });
  assert.equal(res.status, 403);
});

test('40. Pharmacist cannot access unrelated clinical (consultation) notes', async () => {
  const res = await client.get(`/api/consultations/${consultationOneId}`, { token: pharmacistToken });
  assert.equal(res.status, 403);
});

test('41. Unauthorized user cannot access pharmacy inventory', async () => {
  const res = await client.get('/api/pharmacy/inventory', { token: billingToken });
  assert.equal(res.status, 403);
});

test('42. Unauthorized user cannot issue medicine', async () => {
  const res = await client.post('/api/pharmacy/issues', {
    token: billingToken,
    body: { prescriptionId: alphaPrescriptionId, items: [{ medicineId: paracetamolId, quantity: 1 }] },
  });
  assert.equal(res.status, 403);
});

test('43. patientId manipulation fails (server derives patient from visit)', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 21, '10:00');
  const consultationId = await openConsultation(doctorAToken, visitId);
  const res = await client.post('/api/pharmacy/prescriptions', {
    token: doctorAToken,
    body: { visitId, patientId: patientTwoId, consultationId, items: [{ medicineId: paracetamolId, quantity: 1 }] },
  });
  assert.equal(res.status, 400); // patientId provided doesn't match visit's actual patient
});

test('44. prescriptionId manipulation fails', async () => {
  const res = await client.post('/api/pharmacy/issues', {
    token: pharmacistToken,
    body: { prescriptionId: '000000000000000000000000', items: [{ medicineId: paracetamolId, quantity: 1 }] },
  });
  assert.equal(res.status, 404);
});

test('45. batchId manipulation fails (adjustment against a nonexistent batch)', async () => {
  const res = await client.patch('/api/pharmacy/inventory/adjust', {
    token: pharmacistToken,
    body: { batchId: '000000000000000000000000', quantity: -1, reason: 'Nonexistent batch' },
  });
  assert.equal(res.status, 404);
});

test('46. NoSQL injection attempts fail', async () => {
  const res = await client.post('/api/pharmacy/prescriptions', {
    token: doctorAToken,
    body: { visitId: { $gt: '' }, consultationId: consultationOneId, items: [{ medicineId: paracetamolId, quantity: 1 }] },
  });
  assert.equal(res.status, 400);

  const queryRes = await client.get('/api/pharmacy/prescriptions?status[$ne]=null', { token: doctorAToken });
  assert.equal(queryRes.status, 400);
});

test('47. Mass assignment attempts fail', async () => {
  const visitId = await checkInNewVisit(receptionistToken, patientOneId, doctorAId, 22, '10:00');
  const consultationId = await openConsultation(doctorAToken, visitId);
  const res = await client.post('/api/pharmacy/prescriptions', {
    token: doctorAToken,
    body: {
      visitId,
      consultationId,
      items: [{ medicineId: paracetamolId, quantity: 1 }],
      status: 'Dispensed',
      finalizedBy: '000000000000000000000000',
      createdBy: '000000000000000000000000',
    },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.prescription.status, 'Draft');
  assert.equal(res.body.data.prescription.finalizedBy, undefined);
});

test('48. Sensitive fields are not exposed (purchase price hidden from patient view)', async () => {
  const res = await client.get('/api/pharmacy/inventory', { token: patientAlphaToken });
  assert.equal(res.status, 403); // patient has no pharmacy.inventory.view permission at all
});

test('49. Passwords/tokens are never logged (structural — verified via log grep in CI, see backend/README.md)', async () => {
  const res = await client.get('/api/auth/me', { token: pharmacistToken });
  const text = JSON.stringify(res.body);
  assert.ok(!text.includes('passwordHash'));
  assert.ok(!text.includes('TempPass1'));
});

// ---------------------------------------------------------------------------
// 57. everything else regression-checked by the full suite run.
// ---------------------------------------------------------------------------
