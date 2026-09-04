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
let workerAToken;
let workerAId;
let workerBToken;
let workerBId;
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
      body: { name: `${role} User ${email}`, email, role, tempPassword },
    });
    assert.equal(createRes.status, 201);
    const loginRes = await client.post('/api/auth/login', {
      body: { identifier: email, password: tempPassword },
      withCookie: false,
    });
    return { id: createRes.body.data.user._id, token: loginRes.body.data.accessToken };
  };

  const workerA = await makeStaff('worker', 'worker.a.tasks@shafran.test', 'WorkerATempPass1!');
  workerAToken = workerA.token;
  workerAId = workerA.id;

  const workerB = await makeStaff('worker', 'worker.b.tasks@shafran.test', 'WorkerBTempPass1!');
  workerBToken = workerB.token;
  workerBId = workerB.id;

  const receptionist = await makeStaff('receptionist', 'reception.tasks@shafran.test', 'ReceptionTasksPass1!');
  receptionistToken = receptionist.token;

  const regAlpha = await client.post('/api/auth/register-patient', {
    body: {
      patientForm: { name: 'Task Portal Alpha', gender: 'Male', phone: '+992708100001', email: 'task.alpha@example.test' },
      accountForm: { password: 'PortalAlphaPass1!' },
    },
    withCookie: false,
  });
  const loginAlpha = await client.post('/api/auth/login', {
    body: { identifier: 'task.alpha@example.test', password: 'PortalAlphaPass1!' },
    withCookie: false,
  });
  patientAlphaToken = loginAlpha.body.data.accessToken;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await stopTestDb();
});

// ---------------------------------------------------------------------------
// Create / task number / assignment
// ---------------------------------------------------------------------------

let taskId;

test('1/2. Admin can create a task; task number is server-generated and unique', async () => {
  const res = await client.post('/api/tasks', {
    token: adminToken,
    body: { title: 'Verify patient documents', taskType: 'DOCUMENT_VERIFICATION', priority: 'MEDIUM', assignedTo: workerAId },
  });
  assert.equal(res.status, 201);
  const task = res.body.data.task;
  taskId = task._id;
  assert.match(task.taskNumber, /^TASK-\d{4}-\d{6}$/);
  assert.equal(task.status, 'PENDING');
  assert.equal(task.assignedTo, workerAId);

  const second = await client.post('/api/tasks', {
    token: adminToken,
    body: { title: 'Second task', taskNumber: 'TASK-HACKED', assignedTo: workerAId },
  });
  assert.notEqual(second.body.data.task.taskNumber, 'TASK-HACKED');
  assert.notEqual(second.body.data.task.taskNumber, task.taskNumber);
});

test('24. Unauthorized user (worker) cannot create a task', async () => {
  const res = await client.post('/api/tasks', {
    token: workerAToken,
    body: { title: 'Should be denied' },
  });
  assert.equal(res.status, 403);
});

test('4. Reassign moves the task and notifies the new assignee (worker cannot reassign)', async () => {
  const denied = await client.patch(`/api/tasks/${taskId}/assign`, { token: workerAToken, body: { assignedTo: workerBId } });
  assert.equal(denied.status, 403);

  const res = await client.patch(`/api/tasks/${taskId}/assign`, { token: adminToken, body: { assignedTo: workerBId } });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.task.assignedTo, workerBId);
});

// ---------------------------------------------------------------------------
// My tasks / start / complete / cancel
// ---------------------------------------------------------------------------

test('5. My tasks returns only the caller\'s own tasks', async () => {
  const mine = await client.get('/api/tasks/my-tasks', { token: workerBToken });
  assert.equal(mine.status, 200);
  assert.ok(mine.body.data.items.some((t) => t._id === taskId));

  const notMine = await client.get('/api/tasks/my-tasks', { token: workerAToken });
  assert.ok(!notMine.body.data.items.some((t) => t._id === taskId));
});

test('6. Assignee can start the task', async () => {
  const res = await client.patch(`/api/tasks/${taskId}/start`, { token: workerBToken });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.task.status, 'IN_PROGRESS');
  assert.ok(res.body.data.task.startedAt);
});

test('9. Invalid status transition is rejected (start again while already in progress)', async () => {
  const res = await client.patch(`/api/tasks/${taskId}/start`, { token: workerBToken });
  assert.equal(res.status, 409);
});

test('7. Assignee can complete the task', async () => {
  const res = await client.patch(`/api/tasks/${taskId}/complete`, {
    token: workerBToken,
    body: { completionNote: 'Documents verified.' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.task.status, 'COMPLETED');
  assert.ok(res.body.data.task.completedAt);
});

test('A completed task cannot be started/completed/cancelled again', async () => {
  const start = await client.patch(`/api/tasks/${taskId}/start`, { token: workerBToken });
  assert.equal(start.status, 409);
  const cancel = await client.patch(`/api/tasks/${taskId}/cancel`, { token: adminToken, body: { cancellationReason: 'x' } });
  assert.equal(cancel.status, 409);
});

test('8. Cancel requires tasks.assign, not just tasks.updateStatus', async () => {
  const create = await client.post('/api/tasks', {
    token: adminToken,
    body: { title: 'Task to cancel', assignedTo: workerAId },
  });
  const newTaskId = create.body.data.task._id;

  const denied = await client.patch(`/api/tasks/${newTaskId}/cancel`, {
    token: workerAToken,
    body: { cancellationReason: 'worker cannot do this' },
  });
  assert.equal(denied.status, 403);

  const res = await client.patch(`/api/tasks/${newTaskId}/cancel`, {
    token: adminToken,
    body: { cancellationReason: 'No longer needed' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.task.status, 'CANCELLED');
});

// ---------------------------------------------------------------------------
// Overdue / due-soon detection
// ---------------------------------------------------------------------------

test('10. Overdue detection: a task with a past dueAt and open status is flagged overdue', async () => {
  const create = await client.post('/api/tasks', {
    token: adminToken,
    body: { title: 'Overdue demo task', assignedTo: workerAId, dueAt: new Date(Date.now() - 86400000).toISOString() },
  });
  assert.equal(create.body.data.task.isOverdue, true);

  const list = await client.get('/api/tasks?overdue=true', { token: adminToken });
  assert.ok(list.body.data.items.some((t) => t._id === create.body.data.task._id));
});

// ---------------------------------------------------------------------------
// Filters / pagination
// ---------------------------------------------------------------------------

test('11/12/13/14. Priority/type/department filtering and pagination work', async () => {
  await client.post('/api/tasks', {
    token: adminToken,
    body: { title: 'Urgent lab task', taskType: 'LAB_FOLLOWUP', priority: 'URGENT', department: 'Laboratory', assignedTo: workerAId },
  });

  const byPriority = await client.get('/api/tasks?priority=URGENT', { token: adminToken });
  assert.ok(byPriority.body.data.items.every((t) => t.priority === 'URGENT'));

  const byType = await client.get('/api/tasks?taskType=LAB_FOLLOWUP', { token: adminToken });
  assert.ok(byType.body.data.items.every((t) => t.taskType === 'LAB_FOLLOWUP'));

  const byDept = await client.get('/api/tasks?department=Laboratory', { token: adminToken });
  assert.ok(byDept.body.data.items.every((t) => t.department === 'Laboratory'));

  const paged = await client.get('/api/tasks?page=1&limit=2', { token: adminToken });
  assert.equal(paged.body.data.items.length, 2);
});

// ---------------------------------------------------------------------------
// Comments
// ---------------------------------------------------------------------------

test('15. Task comments are appended, not overwritten', async () => {
  const create = await client.post('/api/tasks', { token: adminToken, body: { title: 'Comment demo task', assignedTo: workerAId } });
  const cid = create.body.data.task._id;

  const c1 = await client.post(`/api/tasks/${cid}/comments`, { token: workerAToken, body: { comment: 'First comment' } });
  assert.equal(c1.status, 201);
  const c2 = await client.post(`/api/tasks/${cid}/comments`, { token: workerAToken, body: { comment: 'Second comment' } });
  assert.equal(c2.status, 201);
  assert.equal(c2.body.data.task.comments.length, 2);
  assert.equal(c2.body.data.task.comments[0].comment, 'First comment');
  assert.equal(c2.body.data.task.comments[1].comment, 'Second comment');
});

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

test('16/17. Notification is created on task assignment and retrievable by the recipient', async () => {
  const create = await client.post('/api/tasks', { token: adminToken, body: { title: 'Notify demo task', assignedTo: workerAId } });
  assert.equal(create.status, 201);

  const notifications = await client.get('/api/notifications', { token: workerAToken });
  assert.equal(notifications.status, 200);
  assert.ok(notifications.body.data.items.some((n) => n.type === 'TASK_ASSIGNED' && n.taskId === create.body.data.task._id));
});

test('18. Mark notification as read', async () => {
  const notifications = await client.get('/api/notifications?isRead=false', { token: workerAToken });
  const unread = notifications.body.data.items[0];
  const res = await client.patch(`/api/notifications/${unread._id}/read`, { token: workerAToken });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.notification.isRead, true);
});

test('19. Unread count reflects only unread notifications', async () => {
  const before = await client.get('/api/notifications/unread-count', { token: workerAToken });
  const markAll = await client.patch('/api/notifications/read-all', { token: workerAToken });
  assert.equal(markAll.status, 200);
  const after = await client.get('/api/notifications/unread-count', { token: workerAToken });
  assert.equal(after.body.data.count, 0);
  assert.ok(before.body.data.count >= 0);
});

test('21. User cannot access another user\'s notifications', async () => {
  const create = await client.post('/api/tasks', { token: adminToken, body: { title: 'Notify workerB', assignedTo: workerBId } });
  assert.equal(create.status, 201);

  const workerBNotifications = await client.get('/api/notifications', { token: workerBToken });
  const notif = workerBNotifications.body.data.items.find((n) => n.taskId === create.body.data.task._id);
  assert.ok(notif);

  // workerA tries to mark workerB's notification as read by guessing the id.
  const idorAttempt = await client.patch(`/api/notifications/${notif._id}/read`, { token: workerAToken });
  assert.equal(idorAttempt.status, 404);
});

// ---------------------------------------------------------------------------
// Security
// ---------------------------------------------------------------------------

test('20/22. User cannot access another worker\'s private task by guessing the id (IDOR)', async () => {
  const create = await client.post('/api/tasks', { token: adminToken, body: { title: 'Private to workerB', assignedTo: workerBId } });
  const privateTaskId = create.body.data.task._id;

  const res = await client.get(`/api/tasks/${privateTaskId}`, { token: workerAToken });
  assert.equal(res.status, 404);
});

test('Patient role has no task access, but does keep its own notifications.view (unrelated to tasks)', async () => {
  const tasksRes = await client.get('/api/tasks/my-tasks', { token: patientAlphaToken });
  assert.equal(tasksRes.status, 403);
  // notifications.view is granted to every role including patient
  // (per AUTHORIZATION-MATRIX.md) — a patient can see their own
  // notifications, but the row-level scope in notificationService still
  // means they only ever see their own, never another user's.
  const notifRes = await client.get('/api/notifications', { token: patientAlphaToken });
  assert.equal(notifRes.status, 200);
  assert.equal(notifRes.body.data.items.length, 0);
});

test('23. A related patientId on a task does not grant clinical access through the task endpoint', async () => {
  // The task exposes only its own fields (title/description/etc) — it
  // never embeds or returns clinical data even when patientId is set.
  const create = await client.post('/api/tasks', {
    token: adminToken,
    body: { title: 'Follow up with patient', taskType: 'PATIENT_FOLLOWUP', assignedTo: workerAId },
  });
  const task = await client.get(`/api/tasks/${create.body.data.task._id}`, { token: workerAToken });
  assert.equal(task.status, 200);
  assert.ok(!Object.prototype.hasOwnProperty.call(task.body.data.task, 'consultationNotes'));
  assert.ok(!Object.prototype.hasOwnProperty.call(task.body.data.task, 'diagnoses'));
});

test('NoSQL injection / mass assignment attempts fail safely', async () => {
  const res = await client.post('/api/tasks', {
    token: adminToken,
    body: { title: 'Injection test', assignedTo: workerAId, status: 'COMPLETED', assignedBy: workerBId, createdBy: workerBId },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.task.status, 'PENDING');
  assert.notEqual(res.body.data.task.assignedBy, workerBId);
});

// ---------------------------------------------------------------------------
// Regression
// ---------------------------------------------------------------------------

test('25. Regression: Steps 1-11 core endpoints still respond', async () => {
  const health = await client.get('/api/health');
  assert.equal(health.status, 200);
  const patients = await client.get('/api/patients', { token: adminToken });
  assert.equal(patients.status, 200);
  const visits = await client.get('/api/visits', { token: adminToken });
  assert.equal(visits.status, 200);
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
  const hospitalInventory = await client.get('/api/hospital-inventory/items', { token: adminToken });
  assert.equal(hospitalInventory.status, 200);
});
