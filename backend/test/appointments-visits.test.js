import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestDb, stopTestDb } from './helpers/testServer.js';
import { createClient } from './helpers/httpClient.js';

let app;
let server;
let client;
let connectDB;
let seedAdmin;
let User;
let Patient;
let Appointment;
let Visit;
let visitService;
let baseUrl;

const ADMIN_EMAIL = 'admin@shafran.test';
const ADMIN_PASSWORD = 'SuperSecretAdminPass1!';

let adminToken;
let receptionistToken;
let workerToken;
let doctorAToken;
let doctorBToken;
let doctorAId;
let doctorBId;
let patientOneId; // staff-created patient
let patientTwoId;
let patientAlphaToken; // self-registered patient
let patientAlphaId;
let patientBravoToken;
let patientBravoId;

const dateNDaysFromNow = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

before(async () => {
  await startTestDb();

  process.env.ADMIN_EMAIL = ADMIN_EMAIL;
  process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
  process.env.ADMIN_NAME = 'Test Admin';

  ({ default: app } = await import('../src/app.js'));
  ({ connectDB } = await import('../src/config/db.js'));
  ({ seedAdmin } = await import('../src/seed/seedAdmin.js'));
  ({ User } = await import('../src/models/User.js'));
  ({ Patient } = await import('../src/models/Patient.js'));
  ({ Appointment } = await import('../src/models/Appointment.js'));
  ({ Visit } = await import('../src/models/Visit.js'));
  visitService = await import('../src/services/visitService.js');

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

  const doctorA = await makeStaff('doctor', 'doctor.a@shafran.test', 'DoctorATempPass1!');
  doctorAToken = doctorA.token;
  doctorAId = doctorA.id;

  const doctorB = await makeStaff('doctor', 'doctor.b@shafran.test', 'DoctorBTempPass1!');
  doctorBToken = doctorB.token;
  doctorBId = doctorB.id;

  const patientOneRes = await client.post('/api/patients', {
    token: adminToken,
    body: { name: 'Patient One', gender: 'Male', phone: '+992702000001' },
  });
  patientOneId = patientOneRes.body.data.patient._id;

  const patientTwoRes = await client.post('/api/patients', {
    token: adminToken,
    body: { name: 'Patient Two', gender: 'Female', phone: '+992702000002' },
  });
  patientTwoId = patientTwoRes.body.data.patient._id;

  const regAlpha = await client.post('/api/auth/register-patient', {
    body: {
      patientForm: { name: 'Portal Alpha', gender: 'Male', phone: '+992702100001', email: 'portal.alpha@example.test' },
      accountForm: { password: 'PortalAlphaPass1!' },
    },
    withCookie: false,
  });
  patientAlphaId = regAlpha.body.data.patient._id;
  const loginAlpha = await client.post('/api/auth/login', {
    body: { identifier: 'portal.alpha@example.test', password: 'PortalAlphaPass1!' },
    withCookie: false,
  });
  patientAlphaToken = loginAlpha.body.data.accessToken;

  const regBravo = await client.post('/api/auth/register-patient', {
    body: {
      patientForm: { name: 'Portal Bravo', gender: 'Female', phone: '+992702100002', email: 'portal.bravo@example.test' },
      accountForm: { password: 'PortalBravoPass1!' },
    },
    withCookie: false,
  });
  patientBravoId = regBravo.body.data.patient._id;
  const loginBravo = await client.post('/api/auth/login', {
    body: { identifier: 'portal.bravo@example.test', password: 'PortalBravoPass1!' },
    withCookie: false,
  });
  patientBravoToken = loginBravo.body.data.accessToken;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await stopTestDb();
});

// ---------------------------------------------------------------------------
// 23-25. Foundation from Steps 1-3 still works
// ---------------------------------------------------------------------------

test('23. Step 1 health endpoint still works', async () => {
  const res = await client.get('/api/health');
  assert.equal(res.status, 200);
});

test('24. Step 2 login/auth still works', async () => {
  const res = await client.get('/api/auth/me', { token: adminToken });
  assert.equal(res.status, 200);
});

test('25. Step 3 patient APIs still work', async () => {
  const res = await client.get(`/api/patients/${patientOneId}`, { token: adminToken });
  assert.equal(res.status, 200);
});

// ---------------------------------------------------------------------------
// 1-4. Creation
// ---------------------------------------------------------------------------

let appointmentOneId;

test('1. Authorized receptionist can create appointment', async () => {
  const res = await client.post('/api/appointments', {
    token: receptionistToken,
    body: {
      patientId: patientOneId,
      doctorId: doctorAId,
      date: dateNDaysFromNow(1),
      time: '10:00',
      appointmentType: 'Offline',
      reason: 'Routine check-up',
    },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.appointment.status, 'Requested');
  assert.equal(res.body.data.appointment.bookingSource, 'Reception');
  appointmentOneId = res.body.data.appointment._id;
});

test('2. Unauthorized user cannot create appointment', async () => {
  const res = await client.post('/api/appointments', {
    token: workerToken,
    body: {
      patientId: patientOneId,
      doctorId: doctorAId,
      date: dateNDaysFromNow(1),
      time: '11:00',
      appointmentType: 'Offline',
    },
  });
  assert.equal(res.status, 403);
});

test('3. Existing patient can receive appointment', async () => {
  const res = await client.post('/api/appointments', {
    token: receptionistToken,
    body: {
      patientId: patientTwoId,
      doctorId: doctorAId,
      date: dateNDaysFromNow(1),
      time: '11:30',
      appointmentType: 'Offline',
    },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.appointment.patientId, patientTwoId);
});

test('4. Appointment cannot reference nonexistent patient', async () => {
  const res = await client.post('/api/appointments', {
    token: receptionistToken,
    body: {
      patientId: '000000000000000000000000',
      doctorId: doctorAId,
      date: dateNDaysFromNow(1),
      time: '12:00',
      appointmentType: 'Offline',
    },
  });
  assert.equal(res.status, 404);
});

// ---------------------------------------------------------------------------
// 5-8. Patient self-booking + IDOR
// ---------------------------------------------------------------------------

let alphaAppointmentId;

test('5. Patient can self-book for themselves', async () => {
  const res = await client.post('/api/appointments', {
    token: patientAlphaToken,
    body: {
      doctorId: doctorAId,
      date: dateNDaysFromNow(3),
      time: '09:00',
      appointmentType: 'Online',
    },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.appointment.patientId, patientAlphaId);
  assert.equal(res.body.data.appointment.bookingSource, 'Self');
  alphaAppointmentId = res.body.data.appointment._id;
});

test('6. Patient cannot create appointment for another patient', async () => {
  const res = await client.post('/api/appointments', {
    token: patientAlphaToken,
    body: {
      patientId: patientBravoId, // attacker-supplied — must be ignored
      doctorId: doctorAId,
      date: dateNDaysFromNow(3),
      time: '09:30',
      appointmentType: 'Online',
    },
  });
  assert.equal(res.status, 201);
  // Server derived the identity from the token, not the body.
  assert.equal(res.body.data.appointment.patientId, patientAlphaId);
  assert.notEqual(res.body.data.appointment.patientId, patientBravoId);
});

test('7. Patient can view own appointment', async () => {
  const res = await client.get(`/api/appointments/${alphaAppointmentId}`, { token: patientAlphaToken });
  assert.equal(res.status, 200);
});

test('8. Patient cannot view another patient appointment', async () => {
  const res = await client.get(`/api/appointments/${alphaAppointmentId}`, { token: patientBravoToken });
  assert.equal(res.status, 404);
});

// ---------------------------------------------------------------------------
// 9-10. Search/filter, doctor scoping
// ---------------------------------------------------------------------------

test('9. Receptionist can search/filter appointments', async () => {
  const res = await client.get(
    `/api/appointments?doctorId=${doctorAId}&date=${dateNDaysFromNow(1)}`,
    { token: receptionistToken },
  );
  assert.equal(res.status, 200);
  assert.ok(res.body.data.items.length >= 2);
  assert.ok(res.body.data.items.every((a) => a.doctorId === doctorAId));
});

test('10. Doctor can see authorized (own) appointments only', async () => {
  const res = await client.get('/api/appointments', { token: doctorAToken });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.items.length > 0);
  assert.ok(res.body.data.items.every((a) => a.doctorId === doctorAId));
});

test('10b. Doctor A cannot view Doctor B unrelated appointment', async () => {
  const res = await client.post('/api/appointments', {
    token: receptionistToken,
    body: {
      patientId: patientOneId,
      doctorId: doctorBId,
      date: dateNDaysFromNow(4),
      time: '13:00',
      appointmentType: 'Offline',
    },
  });
  assert.equal(res.status, 201);
  const doctorBAppointmentId = res.body.data.appointment._id;

  const getRes = await client.get(`/api/appointments/${doctorBAppointmentId}`, { token: doctorAToken });
  assert.equal(getRes.status, 404);

  const statusRes = await client.patch(`/api/appointments/${doctorBAppointmentId}/status`, {
    token: doctorAToken,
    body: { status: 'Confirmed' },
  });
  assert.equal(statusRes.status, 404);
});

// ---------------------------------------------------------------------------
// 11-13. Status transitions + check-in
// ---------------------------------------------------------------------------

test('11. Invalid status transition is rejected', async () => {
  const res = await client.patch(`/api/appointments/${appointmentOneId}/status`, {
    token: receptionistToken,
    body: { status: 'Completed' }, // Requested -> Completed is not legal
  });
  assert.equal(res.status, 400);
});

test('12. Valid status transition chain works', async () => {
  const toConfirmed = await client.patch(`/api/appointments/${appointmentOneId}/status`, {
    token: receptionistToken,
    body: { status: 'Confirmed' },
  });
  assert.equal(toConfirmed.status, 200);
  assert.equal(toConfirmed.body.data.appointment.status, 'Confirmed');

  const toArrived = await client.patch(`/api/appointments/${appointmentOneId}/status`, {
    token: receptionistToken,
    body: { status: 'Arrived' },
  });
  assert.equal(toArrived.status, 200);

  const toWaiting = await client.patch(`/api/appointments/${appointmentOneId}/status`, {
    token: receptionistToken,
    body: { status: 'Waiting' },
  });
  assert.equal(toWaiting.status, 200);

  const toConsultation = await client.patch(`/api/appointments/${appointmentOneId}/status`, {
    token: doctorAToken,
    body: { status: 'In Consultation' },
  });
  assert.equal(toConsultation.status, 200);

  const toCompleted = await client.patch(`/api/appointments/${appointmentOneId}/status`, {
    token: doctorAToken,
    body: { status: 'Completed' },
  });
  assert.equal(toCompleted.status, 200);
  assert.equal(toCompleted.body.data.appointment.status, 'Completed');
});

test('13. Check-in timestamps are server-generated, not client-controlled', async () => {
  const res = await client.get(`/api/appointments/${appointmentOneId}`, { token: receptionistToken });
  const arrivedAt = new Date(res.body.data.appointment.arrivedAt);
  const now = Date.now();
  assert.ok(now - arrivedAt.getTime() < 60_000, 'arrivedAt should be near the time it was set, not client-supplied');
});

// ---------------------------------------------------------------------------
// 14. Conflict detection
// ---------------------------------------------------------------------------

test('14. Appointment conflict for the same doctor/time is detected', async () => {
  const date = dateNDaysFromNow(5);
  const first = await client.post('/api/appointments', {
    token: receptionistToken,
    body: { patientId: patientOneId, doctorId: doctorAId, date, time: '14:00', appointmentType: 'Offline' },
  });
  assert.equal(first.status, 201);

  const second = await client.post('/api/appointments', {
    token: receptionistToken,
    body: { patientId: patientTwoId, doctorId: doctorAId, date, time: '14:00', appointmentType: 'Offline' },
  });
  assert.equal(second.status, 409);
});

test('14b. Conflict is freed once the earlier appointment is cancelled', async () => {
  const date = dateNDaysFromNow(6);
  const first = await client.post('/api/appointments', {
    token: receptionistToken,
    body: { patientId: patientOneId, doctorId: doctorAId, date, time: '16:00', appointmentType: 'Offline' },
  });
  assert.equal(first.status, 201);

  const cancel = await client.patch(`/api/appointments/${first.body.data.appointment._id}/status`, {
    token: receptionistToken,
    body: { status: 'Cancelled' },
  });
  assert.equal(cancel.status, 200);

  const second = await client.post('/api/appointments', {
    token: receptionistToken,
    body: { patientId: patientTwoId, doctorId: doctorAId, date, time: '16:00', appointmentType: 'Offline' },
  });
  assert.equal(second.status, 201);
});

// ---------------------------------------------------------------------------
// 15. Walk-in
// ---------------------------------------------------------------------------

test('15. Walk-in appointment works', async () => {
  // Deliberately dateNDaysFromNow(1), not (0): a fixed "today at 17:00"
  // slot starts failing on `assertNotInPast` the moment the suite runs
  // after 17:00 local time — this test isn't exercising same-day-ness,
  // only that appointmentType 'Walk-in' is accepted, so a guaranteed-
  // future slot is both correct and time-of-day-independent.
  const res = await client.post('/api/appointments', {
    token: receptionistToken,
    body: {
      patientId: patientOneId,
      doctorId: doctorBId,
      date: dateNDaysFromNow(1),
      time: '17:00',
      appointmentType: 'Walk-in',
    },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.appointment.appointmentType, 'Walk-in');
});

// ---------------------------------------------------------------------------
// 16-19. Visit linkage + numbering
// ---------------------------------------------------------------------------

test('16. Visit is correctly linked to appointment on check-in', async () => {
  const create = await client.post('/api/appointments', {
    token: receptionistToken,
    body: { patientId: patientOneId, doctorId: doctorAId, date: dateNDaysFromNow(7), time: '10:00', appointmentType: 'Offline' },
  });
  const id = create.body.data.appointment._id;

  await client.patch(`/api/appointments/${id}/status`, { token: receptionistToken, body: { status: 'Confirmed' } });
  const checkin = await client.patch(`/api/appointments/${id}/status`, {
    token: receptionistToken,
    body: { status: 'Arrived' },
  });
  assert.equal(checkin.status, 200);
  assert.ok(checkin.body.data.appointment.visitId);

  const visit = await Visit.findById(checkin.body.data.appointment.visitId);
  assert.equal(String(visit.appointmentId), id);
  assert.equal(String(visit.patientId), patientOneId);
});

test('17. Same appointment cannot accidentally create duplicate visits', async () => {
  const appointment = await Appointment.findOne({ patientId: patientOneId, status: 'Arrived' });
  const actor = { id: doctorAId, role: 'receptionist' };

  const visitA = await visitService.createOrGetVisitForAppointment(appointment, actor);
  const visitB = await visitService.createOrGetVisitForAppointment(appointment, actor);
  assert.equal(String(visitA._id), String(visitB._id));

  const count = await Visit.countDocuments({ appointmentId: appointment._id });
  assert.equal(count, 1);
});

test('18. Visit number increments correctly per patient', async () => {
  const before = await Visit.find({ patientId: patientTwoId }).sort({ visitNumber: 1 });
  const startNumber = before.length > 0 ? before[before.length - 1].visitNumber : 0;

  const create = await client.post('/api/appointments', {
    token: receptionistToken,
    body: { patientId: patientTwoId, doctorId: doctorBId, date: dateNDaysFromNow(8), time: '10:00', appointmentType: 'Offline' },
  });
  const id = create.body.data.appointment._id;
  await client.patch(`/api/appointments/${id}/status`, { token: receptionistToken, body: { status: 'Confirmed' } });
  const checkin = await client.patch(`/api/appointments/${id}/status`, {
    token: receptionistToken,
    body: { status: 'Arrived' },
  });

  const visit = await Visit.findById(checkin.body.data.appointment.visitId);
  assert.equal(visit.visitNumber, startNumber + 1);
});

test('19. Concurrent visit creation cannot create duplicate visit numbers', async () => {
  const date = dateNDaysFromNow(9);
  const appts = await Promise.all(
    [1, 2, 3].map((n) =>
      client.post('/api/appointments', {
        token: receptionistToken,
        body: {
          patientId: patientOneId,
          doctorId: n === 1 ? doctorAId : doctorBId,
          date,
          time: `1${n}:00`,
          appointmentType: 'Offline',
        },
      }),
    ),
  );
  for (const a of appts) assert.equal(a.status, 201);

  await Promise.all(
    appts.map((a) =>
      client.patch(`/api/appointments/${a.body.data.appointment._id}/status`, {
        token: receptionistToken,
        body: { status: 'Confirmed' },
      }),
    ),
  );

  const checkins = await Promise.all(
    appts.map((a) =>
      client.patch(`/api/appointments/${a.body.data.appointment._id}/status`, {
        token: receptionistToken,
        body: { status: 'Arrived' },
      }),
    ),
  );
  for (const c of checkins) assert.equal(c.status, 200);

  const visitIds = checkins.map((c) => c.body.data.appointment.visitId);
  const visits = await Visit.find({ _id: { $in: visitIds } });
  const numbers = visits.map((v) => v.visitNumber);
  assert.equal(new Set(numbers).size, numbers.length, 'expected all distinct visit numbers');
});

// ---------------------------------------------------------------------------
// 20-22. Authorization / injection / mass assignment
// ---------------------------------------------------------------------------

test('20. Unauthorized user cannot modify appointment', async () => {
  const res = await client.patch(`/api/appointments/${appointmentOneId}`, {
    token: workerToken,
    body: { notes: 'tampered' },
  });
  assert.equal(res.status, 403);
});

test('21. NoSQL injection attempts fail', async () => {
  const res = await client.post('/api/appointments', {
    token: receptionistToken,
    body: {
      patientId: { $gt: '' },
      doctorId: doctorAId,
      date: dateNDaysFromNow(1),
      time: '10:00',
      appointmentType: 'Offline',
    },
  });
  assert.equal(res.status, 400);

  const queryRes = await client.get('/api/appointments?status[$ne]=null', { token: receptionistToken });
  assert.equal(queryRes.status, 400);
});

test('22. Mass assignment attempts fail', async () => {
  const res = await client.post('/api/appointments', {
    token: receptionistToken,
    body: {
      patientId: patientOneId,
      doctorId: doctorAId,
      date: dateNDaysFromNow(10),
      time: '10:00',
      appointmentType: 'Offline',
      status: 'Completed',
      bookingSource: 'Self',
      arrivedAt: '2000-01-01T00:00:00.000Z',
      createdBy: '000000000000000000000000',
      visitId: '000000000000000000000000',
    },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.appointment.status, 'Requested');
  assert.equal(res.body.data.appointment.bookingSource, 'Reception');
  assert.equal(res.body.data.appointment.arrivedAt, undefined);
  assert.equal(res.body.data.appointment.visitId, undefined);
});

// ---------------------------------------------------------------------------
// Extra: patient journey foundation (§17), visits list authorization
// ---------------------------------------------------------------------------

test('extra: GET /api/patients/:id/visits returns ordered visit history', async () => {
  const res = await client.get(`/api/patients/${patientOneId}/visits`, { token: adminToken });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.visits.length > 0);
  const numbers = res.body.data.visits.map((v) => v.visitNumber);
  const sorted = [...numbers].sort((a, b) => b - a);
  assert.deepEqual(numbers, sorted, 'expected newest-first ordering');
});

test('extra: a patient cannot read another patient visit history', async () => {
  const res = await client.get(`/api/patients/${patientOneId}/visits`, { token: patientAlphaToken });
  assert.equal(res.status, 404);
});

test('extra: GET /api/visits row-scopes a doctor to their own visits', async () => {
  const res = await client.get('/api/visits', { token: doctorAToken });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.items.every((v) => v.doctorId === doctorAId));
});
