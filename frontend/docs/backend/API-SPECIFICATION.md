# Shafran HMS — REST API Specification

Status: design only. Covers the endpoints needed to implement each module —
not an exhaustive list of every CRUD variant. All routes are prefixed
`/api`. All routes except `/api/auth/login`, `/api/auth/register-patient`,
and `/api/auth/refresh` require a valid access token
(`Authorization: Bearer <token>`). "Permission" is the `resource.action` key
from [AUTHORIZATION-MATRIX.md](AUTHORIZATION-MATRIX.md) required to call the
route; row-level narrowing (own-patient, own-tasks, scoped patient lists) is
applied automatically inside the service and is not repeated per row here.

Every list endpoint supports `?page=&limit=` pagination and returns
`{ data: [...], page, limit, total }`. Every error response is
`{ error: { code, message, fields? } }` (see [SECURITY.md §Error handling](SECURITY.md#brute-force--error-handling)).

## `/api/auth`

| Method & route | Auth | Body | Response | Notes |
|---|---|---|---|---|
| `POST /login` | none | `{ identifier, password }` | `{ accessToken, user }` + refresh cookie | `identifier` = email or phone, matches `AuthContext.login` today |
| `POST /refresh` | refresh cookie | — | `{ accessToken }` | Rotates the refresh token |
| `POST /logout` | access token | — | `204` | Revokes the current refresh token |
| `POST /register-patient` | none | `{ patientForm, accountForm }` | `201 { patient, user }` or `409 { candidate }` | `409` when a phone/email match already exists — see §7 below and [ARCHITECTURE.md §7](ARCHITECTURE.md#7-patient-identity-model) |
| `POST /register-patient/link` | none | `{ patientId, accountForm }` | `201 { patient, user }` | "Use Existing Patient" — server re-verifies phone/email matches `patientId` before linking |
| `POST /reauth` | access token | `{ password }` or `{ pin }` | `{ ok: true, freshUntil }` | Billing step-up re-auth, see [SECURITY.md §Billing security](SECURITY.md#billing-security) |

## `/api/users` — Admin user & access management

| Method & route | Permission | Body / Query | Notes |
|---|---|---|---|
| `GET /` | `users.view` | `?role=&department=&status=` | |
| `GET /:id` | `users.view` | — | Includes `effectivePermissions` |
| `POST /` | `users.create` | `{ name, email, phone, role, department, designation, tempPassword }` | Admin-provisioned staff account |
| `PATCH /:id` | `users.edit` | `{ name, department, designation, staffStatus }` | Cannot change `role` or `permissionOverrides` — those are separate endpoints, see §5/6 of [AUTHORIZATION-MATRIX.md](AUTHORIZATION-MATRIX.md) |
| `PATCH /:id/status` | `users.disable` | `{ isActive }` | Revokes all refresh tokens on disable |
| `PATCH /:id/role` | `users.edit` + `permissions.manage` | `{ role }` | Blocked if `id === req.user.id` |
| `PATCH /:id/permissions` | `permissions.manage` | `{ add: [...], remove: [...] }` | Rejects `users.*`/`permissions.*` unless target role is `admin`; blocked if `id === req.user.id` |
| `POST /:id/reset-credentials` | `users.edit` | — | Issues a one-time temp password, forces change on next login |

## `/api/permissions`

| Method & route | Permission | Notes |
|---|---|---|
| `GET /` | `permissions.view` | Full catalog, for the admin permission picker |
| `GET /roles` | `permissions.view` | Default matrix per role |
| `PATCH /roles/:role` | `permissions.manage` | Edit a role's `defaultPermissions` (not a single user's) |

## `/api/patients`

| Method & route | Permission | Body / Query | Notes |
|---|---|---|---|
| `GET /` | `patients.view` | `?q=&department=&status=` | `q` searches MRN/name/phone/passport, matching `PatientSearchOrRegister.jsx` |
| `GET /:id` | `patients.view` | — | Row-scoped per §4 of [AUTHORIZATION-MATRIX.md](AUTHORIZATION-MATRIX.md) |
| `POST /` | `patients.create` | Full patient form | Reception-created; `registrationChannel: "Reception"` |
| `PATCH /:id` | `patients.edit` | Partial patient fields | |
| `GET /:id/visits` | `visits.view` | — | Assembles the visit timeline server-side — replaces `buildVisits()` |
| `GET /:id/summary` | `visits.view` | — | Replaces `visitSummary()`: total visits, next follow-up, active treatment, etc. |

## `/api/appointments`

| Method & route | Permission | Body / Query | Notes |
|---|---|---|---|
| `GET /` | `appointments.view` | `?patientId=&doctorId=&date=&status=` | |
| `POST /` | `appointments.create` | `{ patientId, doctorId, department, date, time, reason, visitType }` | Patient self-book uses the same route; `createdBy` is inferred from the token |
| `PATCH /:id` | `appointments.edit` | `{ date, time }` | Reschedule |
| `PATCH /:id/status` | `appointments.edit` | `{ status }` | Triggers a `notifications` entry to the patient, matching `UPDATE_APPOINTMENT_STATUS` today |

## `/api/visits`

| Method & route | Permission | Notes |
|---|---|---|
| `POST /` | `visits.view` (system-invoked) | Opened automatically on check-in or IPD admission, not typically called directly by the frontend |
| `GET /:id` | `visits.view` | Full visit detail: consultation, lab, radiology, prescriptions, bill |
| `PATCH /:id/close` | `visits.view` | Marks a visit `Closed` once its terminal appointment status is reached |

## `/api/consultations`

| Method & route | Permission | Body | Notes |
|---|---|---|---|
| `GET /?visitId=` | `consultations.view` | — | |
| `POST /` | `consultations.create` | Full consultation form (`visitId`, `chiefComplaint`, `diagnosis`, …) | Also writes the paired `diagnoses` entry ([DATABASE-SCHEMA.md §10](DATABASE-SCHEMA.md#10-diagnoses)) |
| `PATCH /:id` | `consultations.edit` | Partial fields | `status: "Completed"` closes the consultation stage of the visit timeline |

## `/api/lab`

| Method & route | Permission | Body | Notes |
|---|---|---|---|
| `GET /orders` | `lab.view` | `?patientId=&status=` | |
| `POST /orders` | `lab.create` | `{ patientId, visitId, consultationId, test, priority, notes }` | Doctor-only |
| `PATCH /orders/:id/status` | `lab.edit` | `{ status }` | `Pending → Sample Collected → Testing → Result Entered` |
| `PUT /orders/:id/report` | `lab.edit` | `{ result, referenceRange, remarks, sampleDate }` | Upsert, `status: "Result Entered"` |
| `POST /orders/:id/report/verify` | `lab.verify` | — | Sets `Verified`, notifies doctor + patient (mirrors `SAVE_LAB_REPORT` with `verify: true`) |
| `GET /reports?patientId=` | `lab.view` | — | Row-scoped |

## `/api/radiology`

Same shape as `/api/lab`, with `radiology.*` permissions:

| Method & route | Permission | Notes |
|---|---|---|
| `GET /orders`, `POST /orders` | `radiology.view` / `radiology.create` | Doctor creates |
| `PATCH /orders/:id/status` | `radiology.edit` | `Pending → Scheduled → In Progress → Report Pending` |
| `PUT /orders/:id/report` | `radiology.edit` | Draft findings/impression |
| `POST /orders/:id/report/verify` | `radiology.verify` | |
| `POST /orders/:id/files` | `radiology.upload` | Multipart upload, see [FILE-STORAGE.md](FILE-STORAGE.md) |

## `/api/pharmacy`

| Method & route | Permission | Body | Notes |
|---|---|---|---|
| `GET /prescriptions` | `pharmacy.prescriptions.view` | `?patientId=&status=` | |
| `POST /prescriptions` | `pharmacy.prescriptions.create` | `{ patientId, visitId, consultationId, medicines: [...] }` | Doctor-only |
| `POST /prescriptions/:id/issue` | `pharmacy.prescriptions.issue` | `{ items: [{ medicationId, batch, quantity }] }` | Decrements `pharmacyInventory.stock` per line, writes a transaction per line — see `ISSUE_MEDICINE` in the current reducer for the exact fan-out this replaces |
| `GET /inventory` | `pharmacy.inventory.view` | `?status=lowStock|nearExpiry|expired` | Status computed server-side, replacing `inventoryStatus()` |
| `POST /inventory/stock` | `pharmacy.inventory.add` | `{ medicationId, batch, expiry, supplier, purchasePrice, sellingPrice, quantity, location }` | Upserts by `(medicationId, batch)` — tops up if the batch already exists |
| `GET /inventory/transactions` | `pharmacy.inventory.view` | `?medicationId=&type=` | |

## `/api/inventory` — hospital (asset) inventory

| Method & route | Permission | Body | Notes |
|---|---|---|---|
| `GET /` | `hospital_inventory.view` | `?category=&department=&status=` | |
| `POST /` | `hospital_inventory.create` | `{ name, category, quantity, unit, location, department, condition, supplier }` | Upserts by name, matching `ADD_HOSPITAL_ITEM` |
| `POST /:id/movement` | `hospital_inventory.movement` | `{ type, quantity, location?, department?, notes? }` | `type` = `Assigned to Department, Returned, Marked Damaged, Marked Under Maintenance, Moved, Retired` |
| `GET /:id/transactions` | `hospital_inventory.view` | — | |

## `/api/ipd` — admissions, wards, beds, vitals, nursing notes

| Method & route | Permission | Body | Notes |
|---|---|---|---|
| `GET /wards` | `ipd.view` | — | |
| `GET /beds` | `ipd.view` | `?wardId=&status=` | |
| `GET /admissions` | `ipd.view` | `?status=&wardId=` | |
| `POST /admissions` | `ipd.admit` | `{ patientId, bedId, attendingDoctorId, diagnosis }` | Atomic bed claim, see [DATABASE-SCHEMA.md §15](DATABASE-SCHEMA.md#15-ipdopd-wards-beds-admissions-vitals-nursingnotes); `409` if the bed was already taken |
| `PATCH /admissions/:id/discharge` | `ipd.discharge` | `{ dischargeSummary }` | Frees the bed |
| `PATCH /admissions/:id/transfer` | `ipd.transfer` | `{ bedId }` | Atomic: frees old bed, claims new bed |
| `POST /admissions/:id/vitals` | `ipd.vitals.record` | `{ temperature, bloodPressure, pulse, spo2, respirationRate }` | |
| `POST /admissions/:id/notes` | `ipd.notes.create` | `{ note }` | |

## `/api/billing`

| Method & route | Permission | Body | Notes |
|---|---|---|---|
| `GET /bills` | `billing.view` | `?patientId=&status=` | |
| `POST /bills` | `billing.create` | `{ patientId, visitId, items: [{ description, amount }], discount, taxRate }` | `subtotal`/`taxAmount`/`total` computed server-side from `items`+`taxRate`, never trusted from the client |
| `GET /bills/:id` | `billing.view` | — | |
| `POST /bills/:id/payments` | `billing.payment` | `{ amount, method }` | Requires fresh auth (§Billing security); recomputes `amountPaid`/`balance`/`status` |
| `POST /bills/:id/refund` | `billing.refund` | `{ paymentId, amount, reason }` | Admin-only by default; requires fresh auth; always audited |
| `GET /transactions` | `billing.view` | `?patientId=&method=` | Payments list, matches `pages/billing/Transactions.jsx` |

## `/api/tasks`

| Method & route | Permission | Body | Notes |
|---|---|---|---|
| `GET /` | `tasks.view` | `?assignedTo=&department=&status=` | Non-admin callers are implicitly scoped to `assignedTo: req.user.id` |
| `POST /` | `tasks.create` | `{ title, description, assignedTo, department, patientId?, priority, dueDate }` | |
| `PATCH /:id/status` | `tasks.updateStatus` | `{ status }` | Only the assignee or an admin |
| `POST /:id/comments` | `tasks.comment` | `{ text }` | |

## `/api/notifications`

| Method & route | Permission | Notes |
|---|---|---|
| `GET /` | `notifications.view` | Always implicitly scoped to `req.user.id` — no permission grants access to another user's notifications |
| `PATCH /:id/read` | `notifications.view` | |
| `PATCH /read-all` | `notifications.view` | |

## `/api/files`

| Method & route | Permission | Notes |
|---|---|---|
| `POST /` | `files.upload` | Multipart; see [FILE-STORAGE.md §4](FILE-STORAGE.md#4-access-control--files-are-never-public) |
| `GET /:id/url` | `files.view` | Returns a short-lived signed URL, not the file itself |
| `DELETE /:id` | `files.remove` | |

## `/api/admin`

Thin aggregation endpoints for admin-only views that don't belong to one
module:

| Method & route | Permission | Notes |
|---|---|---|
| `GET /audit` | `audit.view` | `?action=&entity=&patientId=&from=&to=` |
| `GET /reports/overview` | `reports.view` | Dashboard counts (patients, appointments today, open bills, low-stock items) |
| `GET /patients/:id/activity` | `audit.view` | One patient's full audit trail — matches `pages/admin/PatientActivity.jsx` |
