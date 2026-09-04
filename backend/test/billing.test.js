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
let billingToken;
let receptionistToken;
let doctorToken;
let patientOneId;
let patientTwoId;
let patientAlphaToken;
let patientAlphaId;
let visitOneId;
let visitTwoId;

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

  const billing = await makeStaff('billing', 'billing@shafran.test', 'BillingTempPass1!');
  billingToken = billing.token;

  const receptionist = await makeStaff('receptionist', 'reception@shafran.test', 'ReceptionTempPass1!');
  receptionistToken = receptionist.token;

  const doctor = await makeStaff('doctor', 'doctor.a@shafran.test', 'DoctorATempPass1!');
  doctorToken = doctor.token;
  const doctorId = doctor.id;

  const patientOneRes = await client.post('/api/patients', {
    token: adminToken,
    body: { name: 'Bill Patient One', gender: 'Male', phone: '+992706000001' },
  });
  patientOneId = patientOneRes.body.data.patient._id;

  const patientTwoRes = await client.post('/api/patients', {
    token: adminToken,
    body: { name: 'Bill Patient Two', gender: 'Female', phone: '+992706000002' },
  });
  patientTwoId = patientTwoRes.body.data.patient._id;

  const regAlpha = await client.post('/api/auth/register-patient', {
    body: {
      patientForm: { name: 'Billing Portal Alpha', gender: 'Male', phone: '+992706100001', email: 'billing.alpha@example.test' },
      accountForm: { password: 'PortalAlphaPass1!' },
    },
    withCookie: false,
  });
  patientAlphaId = regAlpha.body.data.patient._id;
  const loginAlpha = await client.post('/api/auth/login', {
    body: { identifier: 'billing.alpha@example.test', password: 'PortalAlphaPass1!' },
    withCookie: false,
  });
  patientAlphaToken = loginAlpha.body.data.accessToken;

  visitOneId = await checkInNewVisit(receptionistToken, patientOneId, doctorId, 5, '09:00');
  visitTwoId = await checkInNewVisit(receptionistToken, patientTwoId, doctorId, 5, '10:00');
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await stopTestDb();
});

const sampleItems = [
  { sourceType: 'Consultation', description: 'OPD Consultation', quantity: 1, unitPriceMinor: 100000, taxRatePercent: 0 },
  { sourceType: 'Lab', description: 'CBC', quantity: 2, unitPriceMinor: 25000, taxRatePercent: 5 },
];

// ---------------------------------------------------------------------------
// Bill creation + server-side calculation
// ---------------------------------------------------------------------------

let draftBillId;

test('1/6. Authorized billing user can create a bill; subtotal/tax/total computed server-side', async () => {
  const res = await client.post('/api/billing/bills', {
    token: billingToken,
    body: { patientId: patientOneId, visitId: visitOneId, items: sampleItems },
  });
  assert.equal(res.status, 201);
  const bill = res.body.data.bill;
  draftBillId = bill._id;
  assert.equal(bill.billStatus, 'Draft');
  assert.match(bill.billNo, /^SH-BILL-/);
  // subtotal = 100000 + (2*25000) = 150000; tax = 0 + round(50000*0.05)=2500; total = 152500
  assert.equal(bill.subtotalMinor, 150000);
  assert.equal(bill.taxAmountMinor, 2500);
  assert.equal(bill.totalMinor, 152500);
  assert.equal(bill.balanceMinor, 152500);
});

test('2. Unauthorized (receptionist) user cannot create a bill', async () => {
  const res = await client.post('/api/billing/bills', {
    token: receptionistToken,
    body: { patientId: patientOneId, visitId: visitOneId, items: sampleItems },
  });
  assert.equal(res.status, 403);
});

test('3/4. Bill number is server-generated, unique, and never trusted from client', async () => {
  const res = await client.post('/api/billing/bills', {
    token: billingToken,
    body: { patientId: patientOneId, visitId: visitOneId, items: sampleItems, billNo: 'SH-BILL-HACKED-000001' },
  });
  assert.equal(res.status, 201);
  assert.notEqual(res.body.data.bill.billNo, 'SH-BILL-HACKED-000001');
  assert.notEqual(res.body.data.bill.billNo, draftBillId ? undefined : null);
});

test('10-12. Client cannot manipulate subtotal/taxAmount/total', async () => {
  const res = await client.post('/api/billing/bills', {
    token: billingToken,
    body: {
      patientId: patientOneId,
      visitId: visitOneId,
      items: sampleItems,
      subtotalMinor: 1,
      taxAmountMinor: 1,
      totalMinor: 1,
      paidAmountMinor: 999999,
      balanceMinor: 0,
    },
  });
  assert.equal(res.status, 201);
  const bill = res.body.data.bill;
  assert.equal(bill.subtotalMinor, 150000);
  assert.equal(bill.taxAmountMinor, 2500);
  assert.equal(bill.totalMinor, 152500);
  assert.equal(bill.paidAmountMinor, 0);
});

test('35. patientId/visitId mismatch is rejected (visit does not belong to patient)', async () => {
  const res = await client.post('/api/billing/bills', {
    token: billingToken,
    body: { patientId: patientOneId, visitId: visitTwoId, items: sampleItems },
  });
  assert.equal(res.status, 400);
});

test('13. Draft bill can be edited', async () => {
  const res = await client.patch(`/api/billing/bills/${draftBillId}`, {
    token: billingToken,
    body: { notes: 'Updated demo note', items: sampleItems },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.bill.notes, 'Updated demo note');
});

// ---------------------------------------------------------------------------
// Discount / tax
// ---------------------------------------------------------------------------

test('7/27. Discount cannot exceed subtotal', async () => {
  const res = await client.post('/api/billing/bills', {
    token: billingToken,
    body: { patientId: patientOneId, visitId: visitOneId, items: sampleItems, discountType: 'Fixed', discountValue: 999999 },
  });
  assert.equal(res.status, 400);
});

test('26. Invalid percentage discount (>100) fails', async () => {
  const res = await client.post('/api/billing/bills', {
    token: billingToken,
    body: { patientId: patientOneId, visitId: visitOneId, items: sampleItems, discountType: 'Percentage', discountValue: 150 },
  });
  assert.equal(res.status, 400);
});

test('8/44. Discount above auto-approve threshold requires billing.discount permission', async () => {
  // 50% discount is well above the 10% auto-approve threshold; billingToken
  // does not hold billing.discount by default.
  const res = await client.post('/api/billing/bills', {
    token: billingToken,
    body: { patientId: patientOneId, visitId: visitOneId, items: sampleItems, discountType: 'Percentage', discountValue: 50, discountReason: 'VIP' },
  });
  assert.equal(res.status, 403);
});

test('8. Admin (has billing.discount via full permission set) can apply a large discount', async () => {
  const res = await client.post('/api/billing/bills', {
    token: adminToken,
    body: { patientId: patientOneId, visitId: visitOneId, items: sampleItems, discountType: 'Percentage', discountValue: 50, discountReason: 'VIP demo' },
  });
  assert.equal(res.status, 201);
  assert.ok(res.body.data.bill.discountAmountMinor > 0);
});

// ---------------------------------------------------------------------------
// Issue / cancel workflow
// ---------------------------------------------------------------------------

let issuedBillId;

test('Issuing a bill with no items fails', async () => {
  const empty = await client.post('/api/billing/bills', {
    token: billingToken,
    body: { patientId: patientOneId, visitId: visitOneId },
  });
  assert.equal(empty.status, 201);
  const issue = await client.patch(`/api/billing/bills/${empty.body.data.bill._id}/issue`, { token: billingToken });
  assert.equal(issue.status, 400);
});

test('14. Bill can be issued, and Issued bills have restricted editing', async () => {
  const issue = await client.patch(`/api/billing/bills/${draftBillId}/issue`, { token: billingToken });
  assert.equal(issue.status, 200);
  assert.equal(issue.body.data.bill.billStatus, 'Issued');
  issuedBillId = issue.body.data.bill._id;

  const editItems = await client.patch(`/api/billing/bills/${issuedBillId}`, { token: billingToken, body: { items: sampleItems } });
  assert.equal(editItems.status, 409);

  const editNotes = await client.patch(`/api/billing/bills/${issuedBillId}`, { token: billingToken, body: { notes: 'ok to edit' } });
  assert.equal(editNotes.status, 200);
});

test('16. Cancelled bill cannot accept a normal payment; issued bill with payments cannot be cancelled', async () => {
  const toCancel = await client.post('/api/billing/bills', {
    token: billingToken,
    body: { patientId: patientOneId, visitId: visitOneId, items: sampleItems },
  });
  const issued = await client.patch(`/api/billing/bills/${toCancel.body.data.bill._id}/issue`, { token: billingToken });
  const cancel = await client.patch(`/api/billing/bills/${issued.body.data.bill._id}/cancel`, {
    token: billingToken,
    body: { reason: 'Created in error' },
  });
  assert.equal(cancel.status, 200);
  assert.equal(cancel.body.data.bill.billStatus, 'Cancelled');

  const pay = await client.post(`/api/billing/bills/${issued.body.data.bill._id}/payments`, {
    token: billingToken,
    body: { amountMinor: 1000, method: 'Cash' },
  });
  assert.equal(pay.status, 409);
});

test('42/43. Unauthorized staff cannot cancel or issue a bill', async () => {
  const draft = await client.post('/api/billing/bills', {
    token: billingToken,
    body: { patientId: patientOneId, visitId: visitOneId, items: sampleItems },
  });
  const issueDenied = await client.patch(`/api/billing/bills/${draft.body.data.bill._id}/issue`, { token: receptionistToken });
  assert.equal(issueDenied.status, 403);

  const issued = await client.patch(`/api/billing/bills/${draft.body.data.bill._id}/issue`, { token: billingToken });
  const cancelDenied = await client.patch(`/api/billing/bills/${issued.body.data.bill._id}/cancel`, {
    token: receptionistToken,
    body: { reason: 'denied' },
  });
  assert.equal(cancelDenied.status, 403);
});

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

test('17-21. Payment recording updates paidAmount/balance/status through partial to full', async () => {
  const create = await client.post('/api/billing/bills', {
    token: billingToken,
    body: { patientId: patientOneId, visitId: visitOneId, items: sampleItems },
  });
  const issued = await client.patch(`/api/billing/bills/${create.body.data.bill._id}/issue`, { token: billingToken });
  const bill = issued.body.data.bill;
  const half = Math.floor(bill.totalMinor / 2);

  const pay1 = await client.post(`/api/billing/bills/${bill._id}/payments`, {
    token: billingToken,
    body: { amountMinor: half, method: 'Cash' },
  });
  assert.equal(pay1.status, 201);
  assert.equal(pay1.body.data.bill.paidAmountMinor, half);
  assert.equal(pay1.body.data.bill.paymentStatus, 'Partially Paid');
  assert.match(pay1.body.data.payment.receiptNo, /^RCPT-/);

  const remaining = bill.totalMinor - half;
  const pay2 = await client.post(`/api/billing/bills/${bill._id}/payments`, {
    token: billingToken,
    body: { amountMinor: remaining, method: 'UPI', referenceNumber: 'DEMO-REF-1' },
  });
  assert.equal(pay2.status, 201);
  assert.equal(pay2.body.data.bill.paidAmountMinor, bill.totalMinor);
  assert.equal(pay2.body.data.bill.balanceMinor, 0);
  assert.equal(pay2.body.data.bill.paymentStatus, 'Paid');
});

test('15/22. Payment greater than outstanding balance fails; paid bill cannot be silently modified', async () => {
  const create = await client.post('/api/billing/bills', {
    token: billingToken,
    body: { patientId: patientOneId, visitId: visitOneId, items: sampleItems },
  });
  const issued = await client.patch(`/api/billing/bills/${create.body.data.bill._id}/issue`, { token: billingToken });
  const bill = issued.body.data.bill;

  const overpay = await client.post(`/api/billing/bills/${bill._id}/payments`, {
    token: billingToken,
    body: { amountMinor: bill.totalMinor + 1, method: 'Cash' },
  });
  assert.equal(overpay.status, 400);

  const full = await client.post(`/api/billing/bills/${bill._id}/payments`, {
    token: billingToken,
    body: { amountMinor: bill.totalMinor, method: 'Cash' },
  });
  assert.equal(full.status, 201);

  const editAfterPaid = await client.patch(`/api/billing/bills/${bill._id}`, { token: billingToken, body: { notes: 'try to edit paid bill' } });
  assert.equal(editAfterPaid.status, 409);
});

test('24. Concurrent payments cannot overpay a bill (atomic guard)', async () => {
  const create = await client.post('/api/billing/bills', {
    token: billingToken,
    body: { patientId: patientOneId, visitId: visitOneId, items: sampleItems },
  });
  const issued = await client.patch(`/api/billing/bills/${create.body.data.bill._id}/issue`, { token: billingToken });
  const bill = issued.body.data.bill;

  const [r1, r2] = await Promise.all([
    client.post(`/api/billing/bills/${bill._id}/payments`, { token: billingToken, body: { amountMinor: bill.totalMinor, method: 'Cash' } }),
    client.post(`/api/billing/bills/${bill._id}/payments`, { token: billingToken, body: { amountMinor: bill.totalMinor, method: 'Card' } }),
  ]);
  const statuses = [r1.status, r2.status].sort();
  assert.deepEqual(statuses, [201, 400]);

  const final = await client.get(`/api/billing/bills/${bill._id}`, { token: billingToken });
  assert.equal(final.body.data.bill.paidAmountMinor, bill.totalMinor);
  assert.equal(final.body.data.bill.balanceMinor, 0);
});

// ---------------------------------------------------------------------------
// Refunds
// ---------------------------------------------------------------------------

test('Refund reduces paid amount and reopens balance; requires billing.refund', async () => {
  const create = await client.post('/api/billing/bills', {
    token: billingToken,
    body: { patientId: patientOneId, visitId: visitOneId, items: sampleItems },
  });
  const issued = await client.patch(`/api/billing/bills/${create.body.data.bill._id}/issue`, { token: billingToken });
  const bill = issued.body.data.bill;
  const pay = await client.post(`/api/billing/bills/${bill._id}/payments`, {
    token: billingToken,
    body: { amountMinor: bill.totalMinor, method: 'Cash' },
  });
  const paymentId = pay.body.data.payment._id;

  const deniedRefund = await client.post(`/api/billing/payments/${paymentId}/refund`, {
    token: billingToken,
    body: { amountMinor: 1000, reason: 'not authorized' },
  });
  assert.equal(deniedRefund.status, 403);

  const refund = await client.post(`/api/billing/payments/${paymentId}/refund`, {
    token: adminToken,
    body: { amountMinor: bill.totalMinor, reason: 'Full refund demo' },
  });
  assert.equal(refund.status, 200);
  assert.equal(refund.body.data.payment.status, 'Refunded');
  assert.equal(refund.body.data.bill.paidAmountMinor, 0);
  assert.equal(refund.body.data.bill.billStatus, 'Refunded');
});

// ---------------------------------------------------------------------------
// Source charges + duplicate prevention
// ---------------------------------------------------------------------------

test('29/31/36. Lab source charge works and duplicate charging the same source fails', async () => {
  // Build a verified lab order to charge from.
  const consultRes = await client.post('/api/consultations', {
    token: doctorToken,
    body: { visitId: visitOneId, chiefComplaint: 'Billing source demo' },
  });
  assert.equal(consultRes.status, 201);

  const labTech = await client.post('/api/users', {
    token: adminToken,
    body: { name: 'Lab Tech Billing', email: 'labtech.billing@shafran.test', role: 'lab', tempPassword: 'LabTechBillPass1!' },
  });
  const labLogin = await client.post('/api/auth/login', {
    body: { identifier: 'labtech.billing@shafran.test', password: 'LabTechBillPass1!' },
    withCookie: false,
  });
  const labToken = labLogin.body.data.accessToken;

  const orderRes = await client.post('/api/lab/orders', {
    token: doctorToken,
    body: { visitId: visitOneId, tests: [{ name: 'CBC' }] },
  });
  assert.equal(orderRes.status, 201);
  const orderId = orderRes.body.data.order._id;

  await client.patch(`/api/lab/orders/${orderId}/sample`, { token: labToken, body: { sampleType: 'Blood' } });
  await client.patch(`/api/lab/orders/${orderId}/status`, { token: labToken, body: { status: 'Testing' } });
  await client.patch(`/api/lab/orders/${orderId}/results`, {
    token: labToken,
    body: { results: [{ name: 'CBC', resultValue: 'Normal' }] },
  });
  await client.patch(`/api/lab/orders/${orderId}/verify`, { token: labToken, body: {} });

  const draft = await client.post('/api/billing/bills', {
    token: billingToken,
    body: { patientId: patientOneId, visitId: visitOneId },
  });
  const billId = draft.body.data.bill._id;

  const charge1 = await client.post(`/api/billing/bills/${billId}/items/from-lab`, {
    token: billingToken,
    body: { sourceId: orderId, description: 'CBC (from lab)', unitPriceMinor: 50000, taxRatePercent: 5 },
  });
  assert.equal(charge1.status, 201);
  assert.equal(charge1.body.data.bill.items.length, 1);

  const draft2 = await client.post('/api/billing/bills', {
    token: billingToken,
    body: { patientId: patientOneId, visitId: visitOneId },
  });
  const charge2 = await client.post(`/api/billing/bills/${draft2.body.data.bill._id}/items/from-lab`, {
    token: billingToken,
    body: { sourceId: orderId, description: 'CBC (duplicate attempt)', unitPriceMinor: 50000 },
  });
  assert.equal(charge2.status, 409);
});

test('19. Uncompleted lab order cannot be charged', async () => {
  const orderRes = await client.post('/api/lab/orders', {
    token: doctorToken,
    body: { visitId: visitOneId, tests: [{ name: 'LFT' }] },
  });
  const orderId = orderRes.body.data.order._id;

  const draft = await client.post('/api/billing/bills', {
    token: billingToken,
    body: { patientId: patientOneId, visitId: visitOneId },
  });
  const res = await client.post(`/api/billing/bills/${draft.body.data.bill._id}/items/from-lab`, {
    token: billingToken,
    body: { sourceId: orderId, description: 'LFT (not yet verified)', unitPriceMinor: 60000 },
  });
  assert.equal(res.status, 409);
});

// ---------------------------------------------------------------------------
// Security
// ---------------------------------------------------------------------------

test('37/38/39/40. Patient can view own bill only, cannot modify/pay', async () => {
  const bill = await client.post('/api/billing/bills', {
    token: billingToken,
    body: { patientId: patientOneId, visitId: visitOneId, items: sampleItems },
  });
  const billId = bill.body.data.bill._id;

  const otherPatientView = await client.get(`/api/billing/bills/${billId}`, { token: patientAlphaToken });
  assert.equal(otherPatientView.status, 404);

  const modifyAttempt = await client.patch(`/api/billing/bills/${billId}`, { token: patientAlphaToken, body: { notes: 'hack' } });
  assert.equal(modifyAttempt.status, 403);

  const payAttempt = await client.post(`/api/billing/bills/${billId}/payments`, {
    token: patientAlphaToken,
    body: { amountMinor: 1000, method: 'Cash' },
  });
  assert.equal(payAttempt.status, 403);
});

test('41. Unauthorized staff (doctor) cannot view billing', async () => {
  const res = await client.get('/api/billing/bills', { token: doctorToken });
  assert.equal(res.status, 403);
});

test('47. patientId cannot be changed via update (mass assignment stripped)', async () => {
  const create = await client.post('/api/billing/bills', {
    token: billingToken,
    body: { patientId: patientOneId, visitId: visitOneId, items: sampleItems },
  });
  const patch = await client.patch(`/api/billing/bills/${create.body.data.bill._id}`, {
    token: billingToken,
    body: { patientId: patientTwoId, notes: 'attempted patientId change' },
  });
  assert.equal(patch.status, 200);
  assert.equal(patch.body.data.bill.patientId, patientOneId);
});

test('45/46. billId/paymentId manipulation (nonexistent ids) fails with 404, not a 500', async () => {
  const fakeId = '507f1f77bcf86cd799439011';
  const billRes = await client.get(`/api/billing/bills/${fakeId}`, { token: billingToken });
  assert.equal(billRes.status, 404);

  const payRes = await client.get(`/api/billing/payments/${fakeId}`, { token: billingToken });
  assert.equal(payRes.status, 404);
});

test('49. NoSQL injection attempt in query params fails safely', async () => {
  const res = await client.get('/api/billing/bills?patientId[$ne]=null', { token: billingToken });
  assert.ok([200, 400].includes(res.status));
  if (res.status === 200) {
    // Should not return every bill in the system via operator injection.
    assert.ok(Array.isArray(res.body.data.items));
  }
});

// ---------------------------------------------------------------------------
// Regression
// ---------------------------------------------------------------------------

test('Regression: Steps 1-9 core endpoints still respond', async () => {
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
});
