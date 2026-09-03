# Shafran HMS — Database Schema (MongoDB Atlas)

Status: design only. Field names follow the frontend's existing camelCase
conventions (`src/demo/data/*.js`, `src/demo/store/seed.js`) wherever a field
already exists there, so the eventual API-integration phase (Phase 14 of
[IMPLEMENTATION-PLAN.md](IMPLEMENTATION-PLAN.md)) is a rewire, not a rename.

Conventions used below:
- `_id`: MongoDB ObjectId, every collection.
- A separate human-readable **business ID** (e.g. `SH-000123`, `APT-000045`)
  is kept as its own indexed, unique field wherever the frontend already
  displays one — generated via the `counters` collection (§17), not
  client-side, since concurrent requests can't safely share an in-memory
  counter the way `src/utils/ids.js` does today.
- `ref` = Mongoose `ObjectId` reference. Embedding is used only for data that
  is always read and written as a unit with its parent and never queried on
  its own (line items, comments, doses).
- Every collection has `createdAt`/`updatedAt` via Mongoose timestamps;
  only fields with different semantics are listed explicitly.

## 1. `users`

Login identity for every role, staff and patient alike — the frontend's
`src/demo/data/users.js` (static staff) and `state.accounts` (dynamic
patient logins) unified into one collection.

| Field | Type | Notes |
|---|---|---|
| name | String | |
| email | String, unique sparse | Login identifier; sparse because a staff-created walk-in patient may have no account at all (no `users` doc) |
| phone | String, indexed | Secondary login identifier — patients may log in by phone (`AuthContext.login` already accepts either) |
| passwordHash | String | bcrypt, never returned by any endpoint |
| pin | String (hashed) | Optional. Billing-role step-up re-auth, mirrors `users.js`'s `pin` field — see [SECURITY.md §Billing security](SECURITY.md#billing-security) |
| role | String enum | `admin, receptionist, doctor, lab, pharmacist, radiology, nursing, billing, worker, patient` |
| permissionOverrides | `{ add: [String], remove: [String] }` | Permission keys added/removed on top of the role's defaults — see [AUTHORIZATION-MATRIX.md](AUTHORIZATION-MATRIX.md) |
| department | String, ref `departments.code` | Staff only |
| designation | String | Free-text job title, e.g. "Consultant Oncologist" (matches `title` in `users.js`) |
| staffStatus | String enum | `Active, On Leave, Suspended` — admin-assigned |
| isActive | Boolean, default true | Admin enable/disable. A disabled user fails login and has all active refresh tokens revoked |
| patientId | ObjectId ref `patients`, optional | Present only when `role === "patient"` |
| initials | String | Avatar fallback, cosmetic |
| lastLoginAt | Date | |
| createdBy | ObjectId ref `users`, optional | Who provisioned this account (blank for self-registered patients) |

Indexes: `{ email: 1 }` unique sparse, `{ phone: 1 }` sparse, `{ role: 1 }`,
`{ patientId: 1 }` sparse unique.

## 2. `roles`

Seed-only reference data (10 fixed documents, one per role) holding each
role's **default** permission set. Not user-editable beyond what an admin
does through the permission-management UI touching `defaultPermissions`.

| Field | Type | Notes |
|---|---|---|
| key | String, unique | e.g. `doctor` |
| label | String | Display name, matches `ROLE_LABELS` in `src/utils/permissions.js` |
| defaultPermissions | [String] | Permission keys, e.g. `["patients.view", "consultations.create"]` |
| protected | Boolean | `true` for `admin` — prevents removing `users.manage`/`permissions.manage` from the admin default set |

## 3. `permissions`

Catalog of every valid `resource.action` key — exists so
`permissionOverrides` and `roles.defaultPermissions` can be validated against
a known list, and so the admin UI can render a permission picker without a
hardcoded frontend list. See the full catalog in
[AUTHORIZATION-MATRIX.md](AUTHORIZATION-MATRIX.md).

| Field | Type | Notes |
|---|---|---|
| key | String, unique | e.g. `billing.refund` |
| resource | String | e.g. `billing` |
| action | String | e.g. `refund` |
| description | String | Shown in the admin permission-management UI |

## 4. `departments`

Normalizes the free-text `department` strings the frontend uses today
(`Oncology`, `Cardiology`, `General Medicine`, `Pediatrics`, plus
non-clinical departments like `Administration`, `Housekeeping` used by
hospital-inventory and tasks records in `seed.js`).

| Field | Type | Notes |
|---|---|---|
| code | String, unique | e.g. `ONCOLOGY` |
| name | String | Display name |
| type | String enum | `Clinical, Administrative, Support` |
| headDoctorId | ObjectId ref `doctors`, optional | |
| isActive | Boolean | |

## 5. `doctors`

Clinical profile, separate from `users`, because a doctor can exist for
scheduling/reference purposes without a login (`otherDoctors` in
`src/demo/data/users.js` — three of the four seeded doctors have no
password and can't log in, but appear in every doctor dropdown).

| Field | Type | Notes |
|---|---|---|
| userId | ObjectId ref `users`, optional unique | Null for a doctor with no login |
| name | String | Duplicated from `users.name` when linked, authoritative when not |
| departmentCode | String, ref `departments.code` | |
| specialization | String | |
| qualifications | String | |
| consultationFee | Number, optional | Feeds `billing` line items |
| availability | `[{ dayOfWeek, startTime, endTime }]` | Optional; not exercised by the current frontend but needed once appointment slot-booking is built |
| isActive | Boolean | |

## 6. `patients`

Clinical/demographic profile — the MRN record. Matches
`src/demo/data/patients.js` field-for-field, plus a `userId` back-reference.

| Field | Type | Notes |
|---|---|---|
| mrn | String, unique | `SH-000123`, via `counters` |
| name, dob, gender, phone, whatsapp, email | — | As seeded today |
| nationality, language, address | — | |
| emergencyContact | String | Kept as free text (`"Name (Relation) — phone"`), matching the frontend; not worth normalizing into a sub-object at this scale |
| passportId | String | |
| referredBy | String | Free text (`Self`, `Walk-in`, a doctor's name, `Self (Online)`) |
| departmentCode | String, ref `departments.code` | Primary/registering department |
| primaryDoctorId | ObjectId ref `doctors`, optional | |
| registeredBy | ObjectId ref `users`, optional | Null when `registeredBy: 'self'` in the source data |
| registrationChannel | String enum | `Reception, Self` |
| status | String enum | `Active, Inactive` |
| userId | ObjectId ref `users`, optional unique | Set once a login is linked (self-registered, or reception links one later) |

`age` is **not stored** — it's derived from `dob` at read time (the frontend
currently stores a static `age`, which goes stale; the API computes it on
each response instead).

Indexes: `{ mrn: 1 }` unique, `{ phone: 1 }`, `{ email: 1 }`, text index on
`name` (search-by-name is used in `PatientSearchOrRegister.jsx` and every
role's patient list).

## 7. `appointments`

| Field | Type | Notes |
|---|---|---|
| patientId | ref `patients` | |
| doctorId | ref `doctors` | |
| departmentCode | ref `departments.code` | |
| date, time | String | Kept as separate display fields like the frontend, plus... |
| scheduledAt | Date | ...a real `Date` for sorting/queries (frontend already derives this: `` `${date}T${time}:00` ``) |
| status | String enum | `Requested, Confirmed, Waiting, Arrived, In Consultation, Completed, No-show, Cancelled` |
| visitType | String | `Initial Consultation, Follow-up, Lab Review, Treatment Review, Current Visit`, free text otherwise |
| reason | String | |
| createdBy | ref `users` | |
| visitId | ref `visits`, optional | Set once check-in opens a visit |

## 8. `visits` (Encounters)

New collection — see [ARCHITECTURE.md §9](ARCHITECTURE.md#8-conflicts-gaps-and-assumptions)
for why this doesn't exist as a stored collection in the frontend today.
One patient has many visits; one visit is the anchor every clinical record
of that encounter hangs off.

| Field | Type | Notes |
|---|---|---|
| visitNo | String, unique | `VIS-000123` |
| patientId | ref `patients` | |
| type | String enum | `OPD, IPD` |
| appointmentId | ref `appointments`, optional | Absent for a visit that originates from a direct IPD admission |
| admissionId | ref `admissions`, optional | Present for `type: "IPD"` |
| departmentCode | ref `departments.code` | |
| doctorId | ref `doctors` | Attending/consulting doctor for this visit |
| status | String enum | `Open, Closed` |
| checkedInAt | Date, optional | |
| closedAt | Date, optional | |

Every clinical/financial collection below stores its own `visitId` — the
"visit timeline" (matching `buildVisitStages()` in `src/utils/visits.js`) is
assembled by querying each collection by `visitId`, exactly as the frontend
assembles it by `appointmentId`/`consultationId` today. This keeps each
domain collection independently owned by its module (§3 of
[ARCHITECTURE.md](ARCHITECTURE.md)) rather than embedding everything under
one giant visit document.

## 9. `consultations`

| Field | Type | Notes |
|---|---|---|
| visitId, patientId, doctorId, appointmentId | refs | |
| chiefComplaint, history, examination, diagnosis, investigationAdvised, treatmentPlan, advice, referral, notes | String | As seeded today |
| followUpDate | Date, optional | |
| status | String enum | `Draft, Completed` |
| treatmentResponse | String enum | `Initial, Improving, Stable, Needs Review, No Significant Change` |

## 10. `diagnoses`

A thin, top-level collection populated alongside `consultations` purely so
"this patient's diagnosis history" (used across the oncology-course demo
data and the Admin/Doctor patient-history views) is a single indexed query
instead of a full scan of `consultations`. The full clinical note stays in
`consultations.diagnosis`; this collection is the queryable index over it,
not a replacement.

| Field | Type | Notes |
|---|---|---|
| patientId, visitId, consultationId | refs | |
| description | String | Copied from the consultation at save time |
| type | String enum | `Primary, Secondary` |
| status | String enum | `Active, Resolved` |
| diagnosedBy | ref `doctors` | |
| diagnosedAt | Date | |

## 11. Laboratory: `labOrders`, `labReports`

**labOrders**

| Field | Type | Notes |
|---|---|---|
| patientId, doctorId, visitId, consultationId | refs | `consultationId` optional (a STAT order can be placed without one, per `DEMO_FORWARD_NEW_STAT_LAB_ORDER`) |
| test | String | |
| priority | String enum | `Routine, Urgent, STAT` |
| notes | String | |
| status | String enum | `Pending, Sample Collected, Testing, Result Entered, Verified, Cancelled` |

**labReports**

| Field | Type | Notes |
|---|---|---|
| labOrderId, patientId, visitId | refs | |
| test | String | Denormalized from the order for display without a join |
| sampleDate | Date | |
| result, referenceRange, remarks | String | |
| technicianId, verifierId | ref `users` | |
| status | String enum | `Result Entered, Verified` |
| verifiedAt | Date, optional | |
| fileIds | [ref `files`] | Scanned lab documents, optional |

## 12. Radiology: `radiologyOrders`, `radiologyReports`

**radiologyOrders**

| Field | Type | Notes |
|---|---|---|
| patientId, doctorId, visitId, consultationId | refs | |
| studyType | String | `X-Ray, CT Scan, MRI, Ultrasound, …` |
| bodyPart | String | |
| priority | String enum | `Routine, Urgent` |
| notes | String | |
| status | String enum | `Pending, Scheduled, In Progress, Report Pending, Verified, Cancelled` |
| scheduledAt | Date, optional | |

**radiologyReports**

| Field | Type | Notes |
|---|---|---|
| radiologyOrderId, patientId, visitId | refs | |
| studyType | String | |
| findings, impression | String | |
| radiologistId | ref `users` | |
| status | String enum | `Pending, Verified` |
| verifiedAt | Date, optional | |
| fileIds | [ref `files`] | X-ray/scan images, PDFs |

## 13. Pharmacy: `medications`, `pharmacyInventory`, `pharmacyInventoryTransactions`, `prescriptions`, `medicineIssues`

The frontend's single `inventory` array (`src/demo/data/inventory.js`)
conflates a medicine **catalog** (name, generic, category) with **batch
stock** (batch, expiry, stock levels). The backend splits these because
multiple stock batches share one catalog entry — the frontend already keys
batches by a shared `medicineId` (e.g. every `Ondansetron` batch uses
`MED-006`), this just makes that relationship a real reference instead of a
repeated string.

**medications** (catalog)

| Field | Type | Notes |
|---|---|---|
| name, generic, category | String | |
| defaultUnit | String | `tablet, ml, …` |
| isActive | Boolean | |

**pharmacyInventory** (batch stock)

| Field | Type | Notes |
|---|---|---|
| medicationId | ref `medications` | |
| batch | String | |
| expiry | Date | |
| supplier | String | |
| purchasePrice, sellingPrice | Number | |
| stock, minStock | Number | |
| location | String | |

Unique compound index `{ medicationId: 1, batch: 1 }`.

**pharmacyInventoryTransactions**

| Field | Type | Notes |
|---|---|---|
| pharmacyInventoryId, medicationId | refs | |
| batch | String | Denormalized for display |
| type | String enum | `Stock Added, Medicine Issued, Expired, Damaged, Returned` |
| quantity | Number | Signed |
| previousStock, newStock | Number | |
| performedBy | ref `users` | |
| patientId | ref `patients`, optional | |
| prescriptionId | ref `prescriptions`, optional | |

**prescriptions**

| Field | Type | Notes |
|---|---|---|
| patientId, doctorId, visitId, consultationId | refs | |
| medicines | `[{ medicationId, name, dose, frequency, duration, quantity, instructions }]` | Embedded — a prescription's line items are never queried independently of the prescription |
| status | String enum | `Pending, Partially Issued, Issued, Cancelled` |

**medicineIssues**

| Field | Type | Notes |
|---|---|---|
| prescriptionId, patientId, visitId | refs | |
| items | `[{ medicationId, name, batch, quantity }]` | Embedded |
| issuedBy | ref `users` | |
| issuedAt | Date | |

## 14. Hospital (asset) inventory: `hospitalInventory`, `hospitalInventoryTransactions`

Kept fully separate from pharmacy inventory (different lifecycle: assets are
assigned/returned/damaged/retired, not consumed).

**hospitalInventory**

| Field | Type | Notes |
|---|---|---|
| name, category | String | Category enum matches `ASSET_CATEGORIES` in `src/demo/data/hospitalInventory.js` |
| quantity, available, inUse, damaged, underMaintenance | Number | Invariant: `available + inUse + damaged + underMaintenance <= quantity`, enforced in the service layer on every movement |
| unit | String enum | `Unit, Set, Pair, Box` |
| location | String | |
| departmentCode | ref `departments.code` | |
| condition | String enum | `New, Good, Fair, Worn, Needs Repair` |
| supplier | String | |
| purchaseDate | Date | |
| minStock | Number | |
| notes | String | |

**hospitalInventoryTransactions**

| Field | Type | Notes |
|---|---|---|
| itemId | ref `hospitalInventory` | |
| item | String | Denormalized name snapshot |
| type | String enum | `Stock Added, Assigned to Department, Returned, Marked Damaged, Marked Under Maintenance, Moved, Retired` |
| quantity | Number | |
| location, departmentCode | — | |
| performedBy | ref `users` | |
| notes | String | |

## 15. IPD/OPD: `wards`, `beds`, `admissions`, `vitals`, `nursingNotes`

The frontend generates ward/bed layout in code (`src/demo/data/wards.js`)
and computes bed availability client-side by filtering active admissions —
a race condition under concurrent admissions. Production makes beds a
stateful collection so admission is one atomic conditional update.

**wards**

| Field | Type | Notes |
|---|---|---|
| name | String | |
| departmentCode | ref `departments.code`, optional | |

**beds**

| Field | Type | Notes |
|---|---|---|
| wardId | ref `wards` | |
| room, bedLabel | String | |
| status | String enum | `Available, Occupied, Maintenance` |
| currentAdmissionId | ref `admissions`, optional | |

Admission does `Bed.findOneAndUpdate({ _id, status: 'Available' }, { status:
'Occupied', currentAdmissionId })` — if it matches zero documents, the bed
was taken between page load and submit, and the API returns a conflict
instead of double-booking.

**admissions** (the IPD instantiation of a visit)

| Field | Type | Notes |
|---|---|---|
| patientId, visitId, bedId, wardId | refs | |
| attendingDoctorId | ref `doctors` | |
| diagnosis | String | Admitting diagnosis |
| status | String enum | `Admitted, Discharged, Transferred` |
| admittedBy | ref `users` | |
| admissionDate, dischargeDate | Date | |
| dischargeSummary | String, optional | |

**vitals**

| Field | Type | Notes |
|---|---|---|
| admissionId, patientId | refs | |
| temperature, bloodPressure, pulse, spo2, respirationRate | String | Kept as display strings, matching the seed data (`"128/82"`) |
| recordedBy | ref `users` | |
| recordedAt | Date | |

**nursingNotes**

| Field | Type | Notes |
|---|---|---|
| admissionId, patientId | refs | |
| note | String | |
| recordedBy | ref `users` | |
| recordedAt | Date | |

## 16. Billing: `bills`, `payments`

**bills**

| Field | Type | Notes |
|---|---|---|
| billNo | String, unique | `BILL-000123` |
| patientId, visitId | refs | |
| items | `[{ description, amount }]` | Embedded line items |
| subtotal, discount, taxRate, taxAmount, total | Number | `taxRate`/`taxAmount` are real stored fields, not computed client-side only — matches `CreateInvoiceModal.jsx` already |
| amountPaid, balance | Number | Recomputed on every payment |
| status | String enum | `Unpaid, Partially Paid, Paid` |
| createdBy | ref `users` | |

**payments**

| Field | Type | Notes |
|---|---|---|
| billId, patientId | refs | |
| amount | Number | |
| method | String enum | `Cash, Card, Bank Transfer, Insurance` |
| recordedBy | ref `users` | |
| recordedAt | Date | |

## 17. Operational: `tasks`, `notifications`, `files`, `followUps`, `auditLogs`, `counters`

**tasks**

| Field | Type | Notes |
|---|---|---|
| title, description | String | |
| assignedTo | ref `users` | |
| departmentCode | ref `departments.code` | |
| patientId | ref `patients`, optional | |
| priority | String enum | `Low, Medium, High` |
| dueDate | Date | |
| status | String enum | `Pending, In Progress, Completed` |
| createdBy | ref `users` | |
| comments | `[{ by, byName, at, text }]` | Embedded — always read/written with the task |

**notifications**

| Field | Type | Notes |
|---|---|---|
| userId | ref `users` | |
| code | String | An i18n message key, e.g. `notify.appointmentStatusChanged` — **not** a rendered string, see [ARCHITECTURE.md §12](ARCHITECTURE.md#4-cross-cutting-concerns-where-they-live) and [SECURITY.md](SECURITY.md) |
| params | Object | Interpolation values, e.g. `{ status: "Confirmed" }` |
| link | String | Frontend route to deep-link to |
| read | Boolean | |

**files** — metadata only; binaries live in Firebase Storage, see
[FILE-STORAGE.md](FILE-STORAGE.md).

| Field | Type | Notes |
|---|---|---|
| name, mimeType, size | — | |
| storagePath | String | Firebase Storage object path |
| uploadedBy | ref `users` | |
| patientId | ref `patients` | Every file is patient-scoped for authorization purposes |
| visitId | ref `visits`, optional | |
| relatedType | String enum | `radiologyReport, labReport, patientDocument, other` |
| relatedId | ObjectId, optional | Polymorphic pointer, resolved by `relatedType` |

**followUps** — backs the dedicated `pages/doctor/FollowUps.jsx` and
`pages/patient/FollowUps.jsx` screens with real status instead of scanning
every consultation for a future `followUpDate`.

| Field | Type | Notes |
|---|---|---|
| patientId, visitId, consultationId, doctorId | refs | |
| dueDate | Date | |
| reason | String | |
| status | String enum | `Scheduled, Completed, Missed, Cancelled` |
| resultingAppointmentId | ref `appointments`, optional | Set once the follow-up is booked |

**auditLogs** — append-only, see [SECURITY.md §Audit logging](SECURITY.md#audit-logging).

| Field | Type | Notes |
|---|---|---|
| action | String | e.g. `CHANGE_USER_PERMISSION` |
| entity, entityId | String, ObjectId | |
| patientId, visitId | refs, optional | |
| by | ref `users` | |
| byRole | String | Denormalized, survives a later role change |
| ip | String | |
| before, after | Object, optional | For update actions |
| at | Date | |

**counters** — replaces `src/utils/ids.js`'s in-memory counter.

| Field | Type | Notes |
|---|---|---|
| _id | String | `"patient"`, `"appointment"`, `"visit"`, `"bill"`, … |
| seq | Number | |

## 18. Collections deliberately not created

- **No separate `encounters` collection** — `visits` (§8) is that concept;
  a second name for the same thing would just invite drift.
- **No `messages`/chat collection** — nothing in the frontend implements
  staff messaging; out of scope until asked for.
- **No `insuranceClaims` collection** — no insurance workflow exists in the
  frontend beyond `Insurance` as a payment `method` value.
- **No `documents`/generic-CMS collection** — `files` already covers every
  upload case the frontend has (radiology images, lab documents, patient
  documents).
