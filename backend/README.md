# Shafran HMS — Backend

Node.js + Express + MongoDB (Mongoose) API for Shafran HMS. Lives alongside
the existing React frontend (`../src`) without touching it — see
`../docs/backend/` for the full design docs this implementation follows.

Implemented so far: **Backend Foundation** (Express/Mongo/error-handling
skeleton), **Authentication + Users + Roles + Dynamic Permissions**,
**Patients + Patient Accounts**, **Appointments + Visits/Encounters**,
**Doctor / Consultation (EMR)**, **Laboratory**, **Radiology + Firebase
Storage**, **Pharmacy + Pharmacy Inventory**, **IPD/OPD + Nursing / Ward
Management**, **Billing**, **Hospital Inventory**, **Tasks +
Notifications**, and **Audit Logs + Admin Controls**. Frontend API
integration is a later step, not yet built.

## Setup

```bash
cd backend
npm install
cp .env.example .env   # then fill in real values
npm run seed:admin     # seeds roles/permissions + creates the initial admin
npm run dev
```

`npm run seed:admin` requires `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`
(at least 10 characters). It is idempotent — running it again when the admin
already exists is a no-op. It also seeds the `permissions` and `roles`
reference collections if they're missing (same as running
`npm run seed:reference` on its own).

`npm run seed:patients` seeds a handful of dummy demo patients (some with a
linked portal account, one inactive) so search/duplicate-detection/patient
login have something to exercise manually. Dummy data only, idempotent
(skips any demo record whose phone/email already exists).

## Patients & Patient Accounts

**Two separate concepts, matching ARCHITECTURE.md §7**: a `Patient`
(clinical/registration record, MRN) and a patient's login (a `User` document
with `role: "patient"` and a `patientId` back-reference — not a separate
"PatientAccount" collection, since `users.patientId` already models that
link exactly). A `Patient` can exist with **no** linked `User` (the common
walk-in case) or with **exactly one** (`userId`/`patientId` are a unique
pair in both directions).

- **MRN**: `SH-YYYY-XXXXXX`, e.g. `SH-2026-000125` — the numeric part resets
  to `000001` each calendar year (see "Deviations" for why this differs
  from `DATABASE-SCHEMA.md`'s plain `SH-000123`). Generated server-side only
  via the same atomic `counters`/`nextSequence()` mechanism from Step 1
  (`Counter.findByIdAndUpdate($inc)`), keyed per-year
  (`patient-mrn-<year>`) — concurrent requests can never receive the same
  sequence number, and `mrn` also carries a unique DB index as a second,
  independent guarantee. `mrn` is never accepted from the client on any
  route (create, update, self-registration) — it doesn't exist in any
  request validator's schema at all.
- **Duplicate prevention**: `POST /api/patients` (staff) and
  `POST /api/auth/register-patient` (public) both run the same server-side
  check — normalized phone OR email against existing patients — *before*
  creating, regardless of what the client claims it already searched. A
  match returns `409` with a minimal candidate (`mrn`, `name`, `phone`,
  `email`) instead of silently creating a second MRN. Staff can override
  with `force: true` in the request body (the "Create New Profile Anyway"
  path); the public self-registration endpoint uses `createNewAnyway: true`
  instead, requiring an explicit second call rather than one flag a client
  could set by default.
- **Account linking / self-registration**: `POST /api/auth/register-patient`
  creates a *new* patient + account together (after the duplicate check).
  `POST /api/auth/register-patient/link` attaches a login to an *existing*
  patient record — the request must supply the email or phone already on
  file for that patient (`accountForm.email`/`.phone`), checked
  server-side; a mismatch returns a generic `403` that doesn't reveal which
  field was wrong or whether the record has one on file. Knowing a patient's
  MRN alone is never enough to claim their account. Both endpoints are
  public (no session) and share a dedicated rate limiter
  (`registrationRateLimiter`, same shape as the login limiter, keyed by
  IP + the identifier being registered).

### Row-level authorization (IDOR/BOLA)

A permission (`patients.view`/`.edit`) answers "can this role act on
patients at all" — a second, independent check in
`patientService.assertCanAccessPatient()` answers "which one." A caller
with `role: "patient"` requesting or updating any `:id` other than their
own `patientId` gets `404` (not `403`), so the response can't be used to
confirm whether another id/MRN exists. `GET /api/patients` (list, no `:id`)
is force-scoped to the caller's own record for that role regardless of
query params.

Clinical/support roles (`lab`, `pharmacist`, `radiology`, `nursing`,
`billing`) currently get the same *field-level* minimization
(`patientService.MINIMAL_FIELDS`: id/mrn/name/gender/dob/phone/status only)
but not yet the *row-level* "only patients on my worklist" narrowing
`AUTHORIZATION-MATRIX.md` §4 describes — that requires the Lab/Pharmacy/
Radiology/Billing/IPD modules (orders, prescriptions, admissions, bills) to
exist first, since "on my worklist" is defined by having an active record
in one of those collections. `assertCanAccessPatient()` is the single hook
point where that narrowing gets added per role once each module lands; it
is not scattered across controllers.

### Response projection

`patientService.projectPatient()` is the only place a `Patient` document is
shaped into a response — controllers never `res.json(patientDoc)` directly.
Field sets per role: full record for `admin`/`receptionist`; full minus
`createdBy`/`updatedBy`/`registrationChannel`/`userId` for `doctor`; the
same full set minus internal audit/link metadata for the patient viewing
their own record; and the minimal identification set above for
lab/pharmacist/radiology/nursing/billing.

### Endpoints

| Method & route | Auth / Permission | Notes |
|---|---|---|
| `GET /api/patients` | `patients.view` | `?q=&status=&department=&page=&limit=`; force-scoped to self for `role: "patient"` |
| `GET /api/patients/search` | `patients.view` | `?q=` across MRN/name/phone/passportId (regex-escaped, no injection risk); `403` for `role: "patient"` |
| `GET /api/patients/:id` | `patients.view` | `404` if a patient-role caller requests another patient's id |
| `POST /api/patients` | `patients.create` | Reception-created (`registrationChannel: "Reception"`); `409` + candidate on an unforced duplicate match |
| `PATCH /api/patients/:id` | `patients.edit` | Field-allowlisted by caller role — see "Controlled profile editing" below |
| `POST /api/auth/register-patient` | none (rate-limited) | `{ patientForm, accountForm, createNewAnyway? }` → `201 { patient, user }` or `409 { candidate }` |
| `POST /api/auth/register-patient/link` | none (rate-limited) | `{ patientId, accountForm }` → `201 { patient, user }`; `403` on verification failure, `409` if already linked |

### Controlled profile editing

`PATCH /api/patients/:id` accepts the same request shape for every caller,
but `patientService.updatePatient()` intersects the submitted keys against
a per-role allowlist and returns `403` naming any field outside it —
staff (`STAFF_EDITABLE_FIELDS`) may touch every demographic/registration
field except the immutable ones (`mrn`, `createdBy`, `createdAt`, `userId`,
`registrationChannel` — none of which exist in the update validator's
schema at all, so they're stripped before the allowlist check even runs).
A patient editing their own record (`SELF_EDITABLE_FIELDS`) is limited to
contact/address fields — `phone`, `whatsapp`, `email`, `address`,
`emergencyContact`, `nationality`, `country`, `preferredLanguage` — and
cannot touch identity fields (`name`, `gender`, `dob`, `passportId`) or any
staff-owned field (`status`, `referredBy`, `departmentCode`,
`primaryDoctorId`), preventing self-edited identity fraud.

## Appointments & Visits/Encounters

**Two separate concepts, per the Step 4 task brief**: an `Appointment` is a
scheduled/requested interaction; a `Visit` is the actual clinical encounter
container future modules (consultation, lab, radiology, prescription,
billing) will hang records off via `visitId` — none of those modules exist
yet, so a `Visit` in this step is an empty container with just its linkage
and lifecycle fields. One appointment can open (at most) one visit; one
patient has many visits over time.

### Appointment lifecycle

Centralized in [`src/config/appointmentStatus.js`](src/config/appointmentStatus.js)
— the only place "is this status transition legal" is decided:

```
Requested → Confirmed → Arrived → Waiting → In Consultation → Completed
Requested → Cancelled
Confirmed → Cancelled | No-show
```

`Completed`, `Cancelled`, and `No-show` are terminal — no further
transition is legal from them (an administrative correction workflow, if
ever needed, is explicitly out of scope here). `PATCH /:id/status`
validates every transition against this table server-side; a client
sending `{ "status": "Completed" }` on a `Requested` appointment gets `400`
regardless of what permissions they hold.

`arrivedAt`/`waitingAt`/`consultationStartedAt`/`completedAt`/
`cancelledAt`/`noShowAt` are set from `Date.now()` inside the service on
each transition — none of them appear in any request validator's schema,
so a client cannot backdate or forge a check-in time.

### Authorization

- Permission-gated per action: `appointments.view/create/edit/cancel` —
  exactly the keys already in `AUTHORIZATION-MATRIX.md`'s catalog, no new
  ones invented. `PATCH /:id/status` has no route-level permission check;
  it requires `appointments.cancel` when the target status is `Cancelled`
  and `appointments.edit` for every other transition, decided inside
  `appointmentService.updateAppointmentStatus()` since only the parsed
  body — not the route — knows which one applies.
- **Row-level scoping** (IDOR/BOLA guard, same pattern as
  `patientService.assertCanAccessPatient`):
  - `role: "patient"` — every appointment/visit must belong to their own
    `patientId`, else `404`. `POST /api/appointments` always derives
    `patientId` from the token for a patient caller and silently
    overrides/ignores whatever the request body sent, per the task
    brief's explicit "if request contains another patientId, ignore/reject
    it" instruction. A patient may only ever drive a status to
    `Cancelled` — every other transition needs `appointments.edit`, which
    the `patient` role never has by default.
  - `role: "doctor"` — every appointment/visit must have a matching
    `doctorId`, else `404`. `GET /api/appointments`/`GET /api/visits` with
    no `:id` are force-filtered to the caller's own `doctorId` for this
    role regardless of query params, so a doctor's list view can never
    include another doctor's schedule even by omission of a filter.
- **Patient/doctor references are validated, not trusted**:
  `POST /api/appointments` looks up `patientId` and `doctorId` against the
  database (404/400 if either doesn't resolve to a real `Patient`/an
  active `User` with `role: "doctor"`) rather than accepting client-supplied
  patient/doctor details as authoritative.

### Conflict detection

The same doctor cannot hold two "active" (not cancelled/completed/no-show)
appointments at the exact same `scheduledAt`. Enforced with a **partial
unique DB index** on `{ doctorId, scheduledAt }` (see "Deviations" for why
via a derived `isActiveSlot` boolean rather than a direct status filter) —
this is atomic under concurrency, not just an application-level check a
race condition could slip past. A conflicting create/reschedule surfaces as
`409`. This is a same-slot conflict check only (not overlapping-duration
scheduling) — sized to what the task brief asked for, not a full
scheduling engine.

### Visit numbering & the Appointment → Visit link

A `Visit` opens automatically the moment an appointment transitions to
`Arrived` (check-in) — never via a direct public `POST`, matching
`API-SPECIFICATION.md`'s note that visits are system-opened. Idempotent by
construction: `visitService.createOrGetVisitForAppointment()` returns the
appointment's existing visit if `appointment.visitId` is already set, and
`Visit.appointmentId` additionally carries a unique sparse index as a
second, DB-level guarantee — so processing the same check-in twice (a
double click, a retried request, two concurrent requests) can never open a
second visit for it.

Every visit gets **two** identifiers: `visitNo` (global, `VIS-000123`, via
the same `counters`/`nextSequence()` mechanism as MRNs — matches
`DATABASE-SCHEMA.md` §8) and `visitNumber` (per-patient sequential ordinal
— Visit #1, #2, #3 *for that patient* — the Step 4 task brief's explicit,
additional requirement). Both are atomic `$inc`s, so concurrent check-ins
for the same patient (or different patients) can never collide — verified
under concurrent requests in the test suite.

### Endpoints

| Method & route | Permission | Notes |
|---|---|---|
| `GET /api/appointments` | `appointments.view` | `?patientId=&doctorId=&department=&date=&dateFrom=&dateTo=&status=&appointmentType=&page=&limit=`; row-scoped for `patient`/`doctor` |
| `GET /api/appointments/:id` | `appointments.view` | `404` outside the caller's own scope |
| `POST /api/appointments` | `appointments.create` | Staff or patient self-book (same route); `409` on a doctor/time conflict |
| `PATCH /api/appointments/:id` | `appointments.edit` | Reschedule (`date`/`time`/`endTime`/`notes`) |
| `PATCH /api/appointments/:id/status` | `appointments.edit` or `.cancel` (see above) | Validated against the transition table |
| `GET /api/visits` | `visits.view` | `?patientId=&doctorId=&department=&date=&type=&status=&page=&limit=`; row-scoped for `patient`/`doctor` |
| `GET /api/visits/:id` | `visits.view` | `404` outside the caller's own scope |
| `GET /api/patients/:id/visits` | `visits.view` | Patient Journey foundation (§17) — that patient's visits, newest first; no consultation/lab/prescription detail exists to include yet |

## Consultations (Doctor / EMR)

**Consultation is a clinical record scoped to one Visit, not a permanent
patient field**: `Patient → Visit → Consultation`, matching the task
brief's explicit relationship. `AUTHORIZATION-MATRIX.md` separates the
resource-level "can this role touch consultations at all" question
(`consultations.*` permissions) from the row-level "*which* consultations"
question, and Step 5 leans hard on the second half: a consultation is
reachable only through its own visit/patient/doctor relationships, never by
a syntactically-valid id alone.

### Clinical record structure

One `Consultation` per `Visit` (enforced — see "Concurrency" below):
`patientId, visitId, appointmentId?, doctorId, consultedAt` (server-set,
never client-supplied) plus the clinical body — `chiefComplaint, symptoms,
history, examination, assessment, diagnosisNotes, diagnoses[], 
investigations[], treatmentPlan, advice, doctorNotes, referral, notes,
followUpRequired, followUpDate, followUpInstructions, treatmentResponse`.
No lab results, radiology reports, prescriptions, or billing data live on
this model — `investigations[]` only ever records *that* a doctor flagged
"CBC recommended" or "chest X-ray recommended" (`{ type: Lab|Radiology,
name, notes }`), never an actual order, result, or file; those are later
modules' collections entirely.

`diagnoses[]` is embedded on the consultation (so "multiple diagnoses per
consultation" just works) and mirrored into a top-level `Diagnosis`
collection on every create/update/finalize — matching
`DATABASE-SCHEMA.md` §10's description of `diagnoses` as a thin queryable
index over consultation data, not a second source of truth. The full
clinical text always lives on the `Consultation`; `Diagnosis` rows are
deleted and re-inserted (not edited) whenever the parent consultation's
`diagnoses[]` changes, so they can never drift out of sync.

### Lifecycle: Draft → In Progress → Finalized → Amended

```
Draft ⇄ In Progress  (freely, via PATCH /:id, while unfinalized)
Draft | In Progress → Finalized   (PATCH /:id/finalize)
Finalized | Amended  → Amended    (PATCH /:id/amend)
```

`Finalized` and `Amended` are **locked**: `PATCH /:id` (the ordinary update
route) returns `409` on either, unconditionally — historical clinical data
cannot be silently overwritten by any role, including the consultation's
own doctor or an admin. `finalizedAt`/`finalizedBy` are stamped from
`Date.now()`/the authenticated actor inside the service; neither field
exists in any request validator's schema, so they cannot be supplied by a
client under any circumstance, at create or update time.

**Amendment foundation** (§9 of the task brief — explicitly scoped as a
foundation, not a full workflow): `PATCH /:id/amend` requires a `reason`
(≥5 chars) and a `changes` object using the same field shape as a normal
update. Before applying `changes`, the service snapshots the *current*
value of every field about to change into
`consultation.amendments[].previousValues`, alongside `amendedBy` and
`amendedAt` — so the pre-amendment state is never lost, only ever appended
around. The consultation's status becomes `Amended` (still locked to
ordinary edits — a second correction pushes a second amendment entry, it
doesn't reopen the record for free-form editing).

### Authorization

- Permissions: `consultations.view/create/edit`, exactly as already
  defined in `AUTHORIZATION-MATRIX.md`'s catalog, plus one addition —
  `consultations.finalize` — gating both finalize *and* amend (see
  "Deviations" for why one key covers both rather than a separate
  `.amend`). Only `admin` and `doctor` hold any `consultations.*`
  permission by default; every other staff role (lab, pharmacist,
  radiology, nursing, billing, receptionist, worker) is blocked at the
  route before a request ever reaches a service — clinical notes are never
  incidentally visible to a role that doesn't need them.
- **Row-level scoping**, same `assertCanAccessConsultation` pattern as
  patients/appointments/visits: a `patient` caller must own
  `consultation.patientId` (404 otherwise); a `doctor` caller must own
  `consultation.doctorId` (404 otherwise) — Doctor A can never reach,
  modify, or even discover the existence of Doctor B's consultation.
  `GET /api/consultations` force-filters to the caller's own id for both
  roles regardless of `?patientId=`/`?doctorId=` query params.
- **Visit/relationship integrity is verified server-side, not trusted**
  (`consultationService.createConsultation`): the target `Visit` must
  exist and be `Open`; a `doctor` caller may only create a consultation on
  a visit they're assigned to (`visit.doctorId`) — an unassigned visit may
  be claimed, but a visit already assigned to a *different* doctor returns
  `403` even though the requester syntactically supplied a valid visit id.
  `doctorId` in the request body is only ever honored for an `admin`
  caller; for a `doctor` caller it's always overridden with their own id —
  the exact attack in the task brief's §12 example (`doctorId:
  "doctor-B"`) fails by construction. A supplied `patientId`/
  `appointmentId` that doesn't match the visit's own is rejected with
  `400`, never silently accepted or silently corrected.
- **Patient portal access**: derives ownership from the token exactly like
  Patients/Appointments — a patient can `GET` their own consultations
  (never another patient's, never edit/finalize/amend any — the `patient`
  role holds `consultations.view` only, matching
  `AUTHORIZATION-MATRIX.md`'s "own only" row).

### Concurrency / data integrity

At most one **active** (`Draft`/`In Progress`) consultation per visit —
enforced by a partial unique DB index on `Consultation.visitId`
(`isActiveConsultation: true`), the same pattern as the appointment
conflict guard: atomic under concurrent requests, not just an
application-level pre-check. Once a visit's consultation is finalized, the
index no longer blocks — a new one could theoretically be opened for that
visit — but nothing in this step exercises that path since one visit
maps to one clinical encounter in this model.

### Endpoints

| Method & route | Permission | Notes |
|---|---|---|
| `GET /api/consultations` | `consultations.view` | `?patientId=&visitId=&doctorId=&date=&status=&page=&limit=`; row-scoped for `patient`/`doctor` |
| `GET /api/consultations/:id` | `consultations.view` | `404` outside the caller's own scope; logs `VIEW_SENSITIVE_CLINICAL_RECORD` (ids only) |
| `POST /api/consultations` | `consultations.create` | Full relationship validation against the target `Visit` — see "Authorization" above |
| `PATCH /api/consultations/:id` | `consultations.edit` | `409` if the consultation is `Finalized`/`Amended` |
| `PATCH /api/consultations/:id/finalize` | `consultations.finalize` | `400` if already finalized |
| `PATCH /api/consultations/:id/amend` | `consultations.finalize` | `{ reason, changes }`; `400` unless the consultation is already `Finalized`/`Amended` |
| `GET /api/patients/:id/clinical-history` | `consultations.view` | Patient Journey (§16): that patient's visits, each with its consultation nested, newest visit first |

### Medical data privacy

- No consultation, diagnosis, or clinical-history endpoint is reachable by
  any role without an explicit `consultations.*` permission — there is no
  "authenticated ⇒ can see clinical notes" path anywhere in this module.
- Every `logger` call in `consultationService.js` passes ids and field
  *names* only (`{ actorId, consultationId, fields: Object.keys(updates)
  }`) — never field values, so a chief complaint, examination note, or
  diagnosis text can never end up in an application log. Verified by
  grepping actual test-run log output for known seed/test clinical text
  (zero matches).
- `pino-http` (configured in Step 1) never logs request/response bodies at
  all, only method/url/status/headers — clinical text in a request payload
  was never going to reach the logs regardless of the point above; both
  layers independently prevent it.

## Laboratory

**Relationship chain, per the task brief**: `Patient → Visit → Consultation
→ LabOrder → LabTest (embedded) → LabReport`. No lab data is ever stored on
`Patient` — every order/result is reachable only through its own
visit/patient/doctor relationships, verified server-side on every write,
the same posture as Consultations in Step 5.

### Models

- **`LabTestCatalog`** — a simple, admin-editable list of orderable test
  names (`name, code, category, specimenType, unit, referenceRange,
  isActive`). No external medical coding database, no per-test workflow
  logic — exactly what the task brief asked for and no more.
- **`LabOrder`** — one order, one or many embedded `tests[]` (§3: "avoid
  putting the entire laboratory workflow into one unstructured JSON
  field" — each test is its own structured subdocument with its own
  `resultValue/unit/referenceRange/abnormalFlag/remarks/resultEnteredAt/
  resultEnteredBy`, not a blob). Also carries `orderNo` (server-generated,
  `LAB-000123`), `patientId, visitId, consultationId?, doctorId,
  departmentCode, orderedAt, priority, clinicalIndication, status, sample
  {accessionNumber, sampleType, collectedAt, collectedBy, remarks},
  verifiedBy/At, reportReadyAt, doctorReviewedBy/At, corrections[]`.
- **`LabReport`** — a thin, per-test queryable projection of a `LabOrder`
  (matches `DATABASE-SCHEMA.md` §11's `labReports`: one row per test, test
  name denormalized), written only once a result exists and re-synced
  (deleted + re-inserted, never hand-edited) on every result change. This
  is what `GET /api/lab/reports/:id` and patient-facing report reads serve
  from — the same pattern `Diagnosis` established for `Consultation` in
  Step 5.

### Status workflow

```
Pending → Sample Collected → Testing → Result Entered → Verified/Report Ready
Pending | Sample Collected | Testing → Cancelled
```

Each arrow is owned by exactly one endpoint, which is also the only place
that transition's required data is captured — the generic
`PATCH /:id/status` endpoint can only reach `Testing` (from `Sample
Collected`) or `Cancelled` (from any non-terminal state); it cannot skip
straight to `Sample Collected`, `Result Entered`, or `Verified`/`Report
Ready` under any body it's sent, closing off the "one generic PATCH
bypasses the workflow" failure mode the task brief warns about (§16) by
construction, not by an extra check. `Verified` and `Report Ready` are set
together, in the same `PATCH /:id/verify` call — see "Deviations" for why.
`Verified`/`Report Ready` are locked: the ordinary order-update and
sample/result endpoints all reject with `409` once reached; only
`PATCH /:id/correct` (§20's amendment foundation — same
snapshot-before-overwrite pattern as Consultation amendments in Step 5)
can touch a locked order's results, and only with a `reason`.

### Authorization

- Permissions: `lab.view/create/edit/verify` (all already in
  `AUTHORIZATION-MATRIX.md`'s catalog) plus one addition, `lab.manage`,
  for test-catalog CRUD only (mirrors `settings.manage`/
  `permissions.manage`'s "resource.manage" pattern for admin-only catalog
  control). By default only `admin`+`doctor` hold `lab.create`; only
  `admin`+`lab` hold `lab.edit`/`lab.verify` — receptionist, pharmacist,
  billing, worker have no `lab.*` permission at all and are blocked at the
  route before a request reaches a service, per §18.
- **Row-level scoping**, the same `assertOwnership` pattern as every
  clinical resource so far: a `patient` caller must own
  `order.patientId` (`404` otherwise); a `doctor` caller must own
  `order.doctorId` (`404` otherwise — Doctor A can neither read nor act on
  Doctor B's order, satisfying §19's exact example). `GET /api/lab/orders`
  force-filters to the caller's own id for both roles regardless of query
  params.
- **Doctor review is represented separately from lab verification** (§11):
  `PATCH /:id/review` only ever sets `doctorReviewedBy/At`, is restricted
  to `doctor`/`admin` callers, and never changes `status` or touches
  results — a lab technician's `lab.verify` action and a doctor's review
  are two independent, separately-recorded acts.
- **Order creation validates every relationship server-side**
  (`labOrderService.createLabOrder`), identical reasoning to Step 5's
  consultation creation: the target `Visit` must exist; a `doctor` caller
  may only order for a visit they're assigned to (`403` otherwise, even
  with a syntactically valid visit id — the exact attack in §19's second
  example); a supplied `patientId` must match the visit's own patient
  (`400` otherwise); a supplied `consultationId` must belong to that same
  patient *and* visit (`400` otherwise); `doctorId` is only ever honored
  for an `admin` caller, always overridden with the acting doctor's own id
  otherwise.
- **Patients cannot create lab orders at all** — `patient` holds
  `lab.view` only, never `lab.create`, matching §1's workflow diagram
  ("Doctor/authorized staff → Lab Order") and closing §12/§19's patient
  self-ordering concern by construction rather than a runtime check.

### Patient report access

A `patient` caller's `GET /api/lab/orders`/`GET /api/lab/orders/:id`/
`GET /api/lab/reports/:id` additionally require `order.status ===
"Report Ready"` — `Pending`/`Sample Collected`/`Testing`/`Result Entered`
orders resolve to `404` for their own patient exactly as they would for
someone else's order entirely, so a patient can never observe that an
order exists before it's published, let alone read an in-progress result.
`GET /api/lab/orders` (list) is additionally forced to
`status: "Report Ready"` for a patient caller regardless of any `?status=`
query param.

### Sample collection & accession numbers

`PATCH /:id/sample` requires the order to be `Pending`, generates an
`ACC-000123` accession number server-side via the same atomic
`counters`/`nextSequence()` mechanism as every other business id in this
app (unique DB index as a second guarantee), and stamps
`collectedBy`/`collectedAt` from the authenticated actor/`Date.now()` —
neither is accepted from the request body (the validator schema for this
endpoint only defines `sampleType`/`remarks`; anything else is stripped
before the service ever runs).

### Endpoints

| Method & route | Permission | Notes |
|---|---|---|
| `GET /api/lab/orders` | `lab.view` | `?orderNo=&patientId=&doctorId=&department=&date=&dateFrom=&dateTo=&status=&priority=&test=&page=&limit=`; row/status-scoped for `patient`/`doctor` |
| `GET /api/lab/orders/:id` | `lab.view` | `404` outside the caller's own scope; logs `VIEW_LAB_REPORT` (ids only) |
| `POST /api/lab/orders` | `lab.create` | Full visit/patient/consultation/doctor relationship validation |
| `PATCH /api/lab/orders/:id` | `lab.edit` | `409` once `Sample Collected` or later |
| `PATCH /api/lab/orders/:id/status` | `lab.edit` | Only `Sample Collected → Testing` or `→ Cancelled` — see "Status workflow" |
| `PATCH /api/lab/orders/:id/sample` | `lab.edit` | Generates the accession number; `409` unless `Pending` |
| `PATCH /api/lab/orders/:id/results` | `lab.edit` | `409` unless `Testing`; `400` on an unknown test name |
| `PATCH /api/lab/orders/:id/verify` | `lab.verify` | `409` unless `Result Entered`; `400` if any test is missing a result |
| `PATCH /api/lab/orders/:id/review` | `lab.view` (+ `doctor`/`admin` only) | `409` unless `Report Ready`; independent of verification |
| `PATCH /api/lab/orders/:id/correct` | `lab.verify` | `{ reason, changes }`; `400` unless already `Verified`/`Report Ready` |
| `GET /api/lab/reports/:id` | `lab.view` | Reads from `LabReport`; same patient/doctor scoping as orders |
| `GET /api/lab/tests` | `lab.view` | Test catalog, `?q=&category=&isActive=&page=&limit=` |
| `GET /api/lab/tests/:id` | `lab.view` | |
| `POST /api/lab/tests` | `lab.manage` | |
| `PATCH /api/lab/tests/:id` | `lab.manage` | |

## Radiology + Firebase Storage

**Relationship chain**: `Patient → Visit → Consultation → RadiologyRequest →
RadiologyReport → File`. Same posture as every clinical module so far —
nothing is stored on `Patient`/`Consultation` directly, every read/write is
authorized through the actual relationship, not a syntactically-valid id.
Structurally this module mirrors Laboratory closely (a request/order with a
workflow, a report as its clinical content); the addition here is real
binary file storage.

### Models

- **`RadiologyStudyCatalog`** — simple, admin-editable list of orderable
  studies (`modality, studyName, code, description, isActive`). No
  per-modality workflow logic.
- **`RadiologyRequest`** — `requestNo` (`RAD-000123`, server-generated),
  `patientId, visitId, consultationId?, doctorId, departmentCode, modality,
  studyCatalogId?, studyName, clinicalIndication, priority, requestedAt,
  scheduledAt, status, imagingCompletedAt/By, reportId, doctorReviewedBy/At`.
- **`RadiologyReport`** — a genuinely separate collection (matches
  `DATABASE-SCHEMA.md` §12, unlike `LabReport`'s thin-projection role in
  Step 6): `radiologyRequestId, patientId, visitId, studyName, radiologistId,
  reportedAt, findings, impression, remarks, fileIds[], status, verifiedBy/At,
  corrections[]`. One report per request (unique index on
  `radiologyRequestId`).
- **`File`** — metadata only, matching `DATABASE-SCHEMA.md` §17 /
  `FILE-STORAGE.md` exactly: `name, mimeType, size, checksum, storagePath,
  uploadedBy, patientId, visitId?, relatedType, relatedId, status`. The
  binary never touches MongoDB.

### Status workflow

```
Requested → Scheduled → Imaging Complete → Report Entered → File Uploaded → Verified/Completed
Requested | Scheduled → Cancelled
```

Same ownership-per-endpoint pattern as every workflow so far: the generic
`PATCH /:id/status` can only reach `Cancelled` (and only before imaging
happens); `Scheduled`, `Imaging Complete`, `Report Entered`, and
`File Uploaded` are each reached exclusively through their own dedicated
endpoint. `Verified` and `Completed` are set together in
`PATCH /:id/verify` — see "Deviations" (same simplification made for Lab's
`Verified`/`Report Ready` in Step 6). Once `Completed`, the report is
locked: ordinary report-entry/file-upload endpoints reject with `409`;
only `PATCH /:id/correct` (§7/§20's amendment foundation — identical
snapshot-before-overwrite pattern used by every clinical module) can touch
it, and only with a `reason`.

### Firebase Storage

- **Lazy initialization** (`src/config/firebase.js`): the Admin SDK is
  only initialized the first time a route actually needs Storage — the
  rest of the API (everything through Lab) has nothing to do with file
  storage and must keep working with zero Firebase configuration. A
  missing/invalid config surfaces as a clear `503` from the route that
  needed it, never a silent fallback and never a boot-time crash for the
  whole app. On success, only `Firebase Storage configured for project
  <projectId>` is logged — never the private key or any other credential
  material.
- **`src/services/storageService.js`** is the only thing that ever touches
  the Admin SDK — controllers and `radiologyService.js` call
  `uploadFile()`/`getSignedUrl()`/`deleteFile()` only, per the task
  brief's "controllers should call the storage service" instruction.
- **Test-only in-memory driver**: automated tests run against an isolated
  in-memory MongoDB with no real Firebase project reachable, and per this
  step's own instructions no credentials were faked or requested to make
  one reachable. `storageService` switches to an in-process `Map`-backed
  stand-in **only** when `NODE_ENV=test` (set exclusively by
  `test/helpers/testServer.js`, never by any production configuration
  path) — the authorization/validation logic in front of it (permission
  checks, ownership checks, MIME/extension/signature/size validation) is
  fully exercised either way; only the actual network call to Google is
  swapped out.
- **Signed URLs, not public links**: `GET /api/radiology/files/:fileId`
  never returns file bytes or a permanent URL — after every authorization
  check passes, it mints a 5-minute signed URL via the Admin SDK (matching
  `FILE-STORAGE.md` §4 exactly) and returns that plus `expiresAt`. Knowing
  a `fileId` is worthless without also passing the same
  patient/doctor/permission checks used everywhere else in this module —
  the signed URL is generated *after* authorization, never before.

### Storage path & upload validation

`patients/{patientId}/radiologyReport/{fileId}-{sanitizedFileName}` — per
`FILE-STORAGE.md` §2 exactly. No patient name, no request/report content in
the path; `fileId` is a server-generated UUID, never a client-supplied
value. Upload validation (`src/utils/fileValidation.js`), all server-side
against the actual bytes:

1. Size ≤ `MAX_RADIOLOGY_FILE_SIZE_MB` (default 10MB) — enforced twice:
   `multer`'s own limit (fast-fails oversized uploads before they're fully
   received) and a second explicit check.
2. MIME type ∈ `{application/pdf, image/jpeg, image/png}` (matches
   `FILE-STORAGE.md` §5 / the frontend's existing `ACCEPTED_TYPES` exactly
   — no new types introduced).
3. Extension matches an allow-list *and* matches the declared MIME type —
   a `.png`-named file declaring `image/jpeg` is rejected outright.
4. **Magic-byte signature check** against the actual buffer (`%PDF`,
   `FF D8 FF`, the PNG signature) — a file that merely *claims* to be a
   PDF but isn't is rejected regardless of what its Content-Type or
   filename say, closing the "trust only Content-Type/extension" gap the
   task brief calls out explicitly.
5. The original filename is sanitized (control characters stripped, any
   directory component dropped) for the human-readable `name` field only —
   it is never used to construct the actual storage path.

### Authorization

- Permissions: `radiology.view/create/edit/upload/verify` (all already in
  `AUTHORIZATION-MATRIX.md`'s catalog) plus one addition, `radiology.manage`,
  for study-catalog CRUD only — same `resource.manage` pattern as
  `lab.manage`/`settings.manage`. By default only `admin`+`doctor` hold
  `radiology.create`; only `admin`+`radiology` hold
  `.edit`/`.upload`/`.verify` — receptionist, pharmacist, billing, worker
  hold no `radiology.*` permission and are blocked at the route.
- **Row-level scoping**, identical `assertOwnership` pattern used by every
  clinical module: `patient` must own `request.patientId` (`404`
  otherwise); `doctor` must own `request.doctorId` (`404` otherwise).
  Request creation validates the target `Visit` exists, that a `doctor`
  caller is assigned to it (`403` if assigned to someone else), that a
  supplied `patientId`/`consultationId` agrees with the visit (`400`
  otherwise) — identical reasoning to Lab/Consultation in Steps 5–6.
- **File access re-derives authorization from the file's owning
  request every time** (`radiologyService.getRadiologyFileUrl`): loads
  `File → RadiologyReport → RadiologyRequest`, then applies the exact same
  ownership + patient-completed-only checks as reading the request
  itself. A `fileId` alone — even a syntactically valid one — is never
  sufficient; the request must be reachable independently.
- **Doctor review, separate from lab-style verification**: `PATCH
  /:id/review` only ever sets `doctorReviewedBy/At`, restricted to
  `doctor`/`admin`, never touches `status` or report content.
- **Patients cannot create radiology requests** — `patient` holds
  `radiology.view` only, matching the "Doctor/Authorized staff" workflow
  diagram and closing the self-ordering concern by construction.

### Patient report access

Identical rule to Lab: a `patient` caller's request/report/file reads all
additionally require `request.status === "Completed"` — `Requested`
through `File Uploaded` all resolve to `404` for their own patient, exactly
as another patient's request would. `GET /api/radiology/requests/:id`
additionally nulls out the nested `report` for a patient caller if
somehow reached before `Verified` (defense in depth on top of the
status gate).

### Endpoints

| Method & route | Permission | Notes |
|---|---|---|
| `GET /api/radiology/requests` | `radiology.view` | `?requestNo=&patientId=&doctorId=&department=&modality=&date=&dateFrom=&dateTo=&status=&priority=&page=&limit=`; row/status-scoped for `patient`/`doctor` |
| `GET /api/radiology/requests/:id` | `radiology.view` | Returns `{ request, report }`; `404` outside the caller's scope |
| `POST /api/radiology/requests` | `radiology.create` | Full visit/patient/consultation/doctor/study validation |
| `PATCH /api/radiology/requests/:id` | `radiology.edit` | `409` once `Scheduled` or later |
| `PATCH /api/radiology/requests/:id/status` | `radiology.edit` | Only `→ Cancelled`, and only before imaging |
| `PATCH /api/radiology/requests/:id/schedule` | `radiology.edit` | `{ scheduledAt }`; `409` unless `Requested` |
| `PATCH /api/radiology/requests/:id/complete-imaging` | `radiology.edit` | `409` unless `Scheduled` |
| `PATCH /api/radiology/requests/:id/report` | `radiology.edit` | Upserts the report; `409` unless `Imaging Complete`/`Report Entered` |
| `POST /api/radiology/requests/:id/files` | `radiology.upload` | Multipart, field name `file`; `409` unless `Report Entered`/`File Uploaded` |
| `PATCH /api/radiology/requests/:id/verify` | `radiology.verify` | `409` unless `File Uploaded` |
| `PATCH /api/radiology/requests/:id/review` | `radiology.view` (+ `doctor`/`admin` only) | `409` unless `Completed`; independent of verification |
| `PATCH /api/radiology/requests/:id/correct` | `radiology.verify` | `{ reason, changes }`; `400` unless already `Verified`/`Completed` |
| `GET /api/radiology/files/:fileId` | `radiology.view` | Returns `{ url, expiresAt, name, mimeType, size }` — never the file bytes, never a permanent link |
| `GET /api/radiology/studies` | `radiology.view` | Study catalog, `?q=&modality=&isActive=&page=&limit=` |
| `GET /api/radiology/studies/:id` | `radiology.view` | |
| `POST /api/radiology/studies` | `radiology.manage` | |
| `PATCH /api/radiology/studies/:id` | `radiology.manage` | |

## Pharmacy + Pharmacy Inventory

**Relationship chain**: `Patient → Visit → Consultation → Prescription →
MedicineIssue`, backed by a separate `Medicine → PharmacyBatch →
PharmacyInventoryTransaction` inventory model. Same posture as every
clinical module so far for the prescription side (ownership derived from
the relationship chain, never trusted from the client); the inventory side
adds a new concern — **stock can never go negative, even under concurrent
requests, without a multi-document database transaction being available**
(see "Deviations" for why, and how that's handled).

### Models

- **`Medicine`** (catalog) — `name, genericName, brandName, dosageForm,
  strength, unit, category, isActive, minStock, totalQuantity`.
  `totalQuantity` is a denormalized rollup of all Active batches'
  `remainingQuantity` for this medicine, kept in sync on every
  stock-changing operation — the batches remain the source of truth, this
  is a cache so a low-stock check never has to sum batches on every read.
- **`PharmacyBatch`** — one row per delivery: `medicineId, batchNumber,
  expiryDate, supplier, purchasePrice, issuePrice, quantity,
  remainingQuantity, minStock, receivedDate, location, status`. Unique
  compound index on `{ medicineId, batchNumber }` (matches
  `DATABASE-SCHEMA.md` exactly) — topping up an existing batch number
  increments its quantity rather than creating a duplicate row.
- **`PharmacyInventoryTransaction`** — append-only ledger, one row per
  stock-changing operation, never edited after creation:
  `medicineId, batchId, transactionType (STOCK_IN | MEDICINE_ISSUE |
  ADJUSTMENT | RETURN | EXPIRED | DAMAGED), quantity (signed),
  previousStock, newStock, performedBy, patientId?, prescriptionId?,
  issueId?, reason`.
- **`Prescription`** — the doctor's clinical instruction, embedded
  `items[]` (`medicineId, name, genericName, strength, dosage, frequency,
  route, duration, quantity, unit, instructions, notes,
  dispensedQuantity`). `dispensedQuantity` is the *only* field the
  pharmacy side ever mutates — never the clinically-prescribed fields,
  which stay exactly what the doctor wrote regardless of what the
  pharmacist later does.
- **`MedicineIssue`** — what the pharmacist actually dispensed, kept
  entirely separate from `Prescription` (§3 of the task brief): embedded
  `items[]` each referencing the *exact batch* used
  (`medicineId, name, batchId, batchNumber, prescribedQuantity,
  issuedQuantity, unit, issuePrice, lineTotal`). `issuePrice`/`lineTotal`
  are snapshotted at issue time — a later change to `Medicine`/
  `PharmacyBatch` pricing never rewrites a historical issue's total.
  Preserves exactly the fields a future Billing module will need
  (medicine, batch, quantity, issue price, line total, patient, visit)
  without building Billing itself.

### Prescription lifecycle

```
Draft → Finalized → Partially Dispensed → Dispensed
Finalized → Cancelled
```

`Draft` is freely editable (`PATCH /:id`) by the prescribing doctor only;
`PATCH /:id/finalize` locks it — every state after `Draft` rejects ordinary
edits with `409`. There is no cancellation endpoint in this step (not part
of the required API surface — see "Deviations"); a `Cancelled` prescription
can still exist (e.g. seeded directly, or set by a future module) and is
rejected by the dispensing endpoint with `409` regardless of how it got
there.

### Dispensing workflow

`POST /api/pharmacy/issues` takes `{ prescriptionId, items: [{ medicineId,
quantity }] }` — **the client never selects a batch**; the server always
does, via FEFO (First-Expiry-First-Out), per §12 of the task brief. For
each requested line:

1. The line is validated against the prescription itself *before any stock
   is touched* — must be `Finalized`/`Partially Dispensed`, the medicine
   must actually be on the prescription, and the requested quantity must
   not exceed what's still owed (`quantity − dispensedQuantity`). A
   request naming a medicine that isn't on the prescription fails the
   *entire* call with `400` before a single unit is allocated.
2. Active, unexpired, in-stock batches for that medicine are queried
   sorted by `expiryDate` ascending, then consumed greedily until the
   requested quantity is satisfied or stock runs out — a single line can
   span multiple batches.
3. If less is available than requested, **that's dispensed as a partial**
   (§16) rather than failing the line — `dispensedQuantity` reflects what
   was actually given, and the prescription's status becomes `Partially
   Dispensed` unless every line is now fully satisfied (`Dispensed`). Only
   if *zero* units are available for *every* requested line does the whole
   call fail, with `409`.
4. Expired and `Inactive` batches are never candidates — filtered out of
   the FEFO query entirely, not merely deprioritized.

**Stock integrity without a multi-document transaction**: each batch
decrement is `PharmacyBatch.findOneAndUpdate({ _id, remainingQuantity: {
$gte: takeQty} }, { $inc: { remainingQuantity: -takeQty } })` — atomic and
race-free on that single document regardless of concurrent requests, which
is what actually prevents negative stock (verified under concurrent
requests in the test suite). If something fails *after* one or more
batches were already decremented (e.g. saving the `MedicineIssue` itself),
a best-effort compensation step adds every consumed unit back before the
error propagates — not a true rollback, but keeps stock consistent in the
common failure case. See "Deviations" for why this pattern was used
instead of `mongoose`'s session/transaction API.

### Stock addition, adjustment, and returns

- **`POST /api/pharmacy/stock/in`** (also aliased as `POST
  /api/pharmacy/batches`): creates a new batch, or tops up an existing one
  (same `medicineId`+`batchNumber`) — never overwrites `expiryDate` on an
  existing batch (would silently corrupt FEFO ordering for stock already
  counted under the original expiry). Always writes one `STOCK_IN`
  transaction; `previousStock`/`newStock`/`performedBy`/timestamps are
  always server-derived, never accepted from the request body.
- **`PATCH /api/pharmacy/inventory/adjust`** (`pharmacy.inventory.adjust`
  — the one genuinely new permission for this module beyond an existing
  key): a signed `quantity` delta + mandatory `reason`, same atomic
  `$gte`-guarded update as dispensing — an adjustment that would drive
  stock negative is rejected with `409`, not silently clamped.
- **`POST /api/pharmacy/issues/return`** (`pharmacy.issue.return`, the
  other new permission): records an auditable `RETURN` transaction against
  the original issue — validated against what was actually issued net of
  prior returns. Per §30's explicit instruction, it **deliberately does
  not automatically restock the batch** ("avoid allowing returned medicine
  to be restocked automatically if business rules later require
  inspection") — restocking after a real inspection is a separate,
  explicit `pharmacy.inventory.adjust` action.

### Expiry & low-stock status

`GET /api/pharmacy/inventory` (aliased to the same handler as `GET
/api/pharmacy/batches`) returns every batch with a computed `stockStatus`:
`Expired` (past `expiryDate`) → `Near Expiry` (within
`PHARMACY_NEAR_EXPIRY_DAYS`, default 90) → `Low Stock` → `Normal`. Expiry
is inherently per-batch; **Low Stock is deliberately evaluated against the
parent `Medicine`'s aggregate `totalQuantity`/`minStock`, not the
individual batch's own quantity** — a batch is often small by design (one
partial delivery) without that meaning the medicine overall is short, so
per-batch low-stock would be a false signal. Nothing is stored/cached as a
stale status — every read recomputes it from current `quantity`/
`expiryDate` fields.

### Authorization

- Permissions: `pharmacy.prescriptions.view/create/issue` and
  `pharmacy.inventory.view/add/edit` (all already in
  `AUTHORIZATION-MATRIX.md`'s catalog) plus four additions —
  `pharmacy.prescriptions.edit`, `pharmacy.prescriptions.finalize`,
  `pharmacy.inventory.adjust`, `pharmacy.issue.return` — see "Deviations"
  for why exactly these four. `doctor` holds the prescription-authoring
  keys; `pharmacist` holds the inventory/dispensing keys; neither role
  gets the other's — a pharmacist cannot edit a prescription's clinical
  content, and a doctor cannot touch inventory.
- **Row-level scoping**, identical `assertOwnership` pattern to every
  clinical module: `patient` must own `prescription.patientId`/
  `issue.patientId` (`404` otherwise); `doctor` must own
  `prescription.doctorId` (`404` otherwise). `pharmacist`/`admin` are not
  further row-scoped, matching `AUTHORIZATION-MATRIX.md` (pharmacy
  inventory/dispensing isn't marked "(scoped)" the way `patients.view` is
  for other clinical/support roles).
- **Prescription creation validates every relationship server-side**
  (`prescriptionService.createPrescription`), identical reasoning to every
  prior clinical-creation flow: the target `Visit` must exist; a `doctor`
  caller may only prescribe for a visit they're assigned to (`403`
  otherwise); a supplied `patientId` must match the visit's own patient
  (`400` otherwise); `consultationId` is required and must belong to that
  same patient *and* visit (`400` otherwise); `doctorId` is only ever
  honored for an `admin` caller, always overridden with the acting
  doctor's own id otherwise.
- **Prescription line items are re-resolved from the `Medicine` catalog
  server-side**, not trusted from the client — a request only supplies
  `medicineId` + the clinical instruction fields (dosage/frequency/route/
  duration/quantity); `name`/`genericName`/`strength` are always looked up
  fresh from the referenced `Medicine`, so a client can't misrepresent
  which medicine a line actually refers to.
- **Pharmacist view is minimized**: pharmacy routes never expose
  consultation notes or unrelated medical history — a pharmacist calling
  `GET /api/consultations/:id` is blocked by that module's own permission
  gate (`pharmacy` role holds no `consultations.*` key at all), exactly
  like every other non-clinical-notes role in this app.

### Endpoints

| Method & route | Permission | Notes |
|---|---|---|
| `GET /api/pharmacy/medicines` | `pharmacy.inventory.view` | `?q=&category=&isActive=&page=&limit=` |
| `GET /api/pharmacy/medicines/:id` | `pharmacy.inventory.view` | |
| `POST /api/pharmacy/medicines` | `pharmacy.inventory.add` | `409` on a duplicate name+strength+dosageForm |
| `PATCH /api/pharmacy/medicines/:id` | `pharmacy.inventory.edit` | |
| `GET /api/pharmacy/batches` / `GET /api/pharmacy/inventory` | `pharmacy.inventory.view` | `?medicineId=&batchNumber=&supplier=&status=&page=&limit=`; both routes call the same handler |
| `GET /api/pharmacy/batches/:id` | `pharmacy.inventory.view` | |
| `POST /api/pharmacy/batches` / `POST /api/pharmacy/stock/in` | `pharmacy.inventory.add` | Creates or tops up a batch; always writes a `STOCK_IN` transaction |
| `PATCH /api/pharmacy/batches/:id` | `pharmacy.inventory.edit` | Supplier/price/location/status only — never `quantity` |
| `PATCH /api/pharmacy/inventory/adjust` | `pharmacy.inventory.adjust` | `{ batchId, quantity, reason }`; `409` if it would go negative |
| `GET /api/pharmacy/inventory/transactions` | `pharmacy.inventory.view` | `?medicineId=&batchId=&transactionType=&dateFrom=&dateTo=&page=&limit=` |
| `GET /api/pharmacy/prescriptions` | `pharmacy.prescriptions.view` | `?patientId=&visitId=&doctorId=&status=&page=&limit=`; row-scoped for `patient`/`doctor` |
| `GET /api/pharmacy/prescriptions/:id` | `pharmacy.prescriptions.view` | `404` outside the caller's own scope |
| `POST /api/pharmacy/prescriptions` | `pharmacy.prescriptions.create` | Full visit/patient/consultation/doctor validation |
| `PATCH /api/pharmacy/prescriptions/:id` | `pharmacy.prescriptions.edit` | `409` once `Draft` has ended |
| `PATCH /api/pharmacy/prescriptions/:id/finalize` | `pharmacy.prescriptions.finalize` | `400` if already finalized |
| `GET /api/pharmacy/issues` | `pharmacy.prescriptions.view` | `?patientId=&prescriptionId=&page=&limit=`; row-scoped for `patient` |
| `GET /api/pharmacy/issues/:id` | `pharmacy.prescriptions.view` | |
| `POST /api/pharmacy/issues` | `pharmacy.prescriptions.issue` | FEFO batch selection; partial dispensing supported |
| `POST /api/pharmacy/issues/return` | `pharmacy.issue.return` | Ledger entry only — does not auto-restock |

## IPD/OPD + Nursing / Ward Management

OPD already exists as `Visit(type:'OPD')` from Step 4 (appointment
check-in); this step adds IPD as `Visit(type:'IPD')`, opened by
`Admission` creation rather than an appointment check-in — completing the
loop Step 4's design notes flagged as pending (`visitService.createVisitForAdmission`).

**Ward/Room/Bed catalog** (`/api/ipd/wards`, `/rooms`, `/beds`): a 3-tier
catalog, admin/nursing-managed via `ipd.manage`. `Bed.status` (Available /
Occupied / Reserved / Maintenance / Blocked) plus `Bed.currentAdmissionId`
is a denormalized fast-read cache; the DB-level source of truth for who
was ever in a bed and when is the separate `BedAssignment` collection
(never overwritten — released, not deleted, on transfer/discharge).

**Admission** (`/api/ipd/admissions`) status workflow — see
`config/ipdStatus.js`:

```
Requested --[bed assigned]--> Admitted --[status]--> Active
  --[status]--> Discharge Requested --[POST /discharge]--> Discharged
(any non-terminal state) --[status]--> Cancelled
```

`Requested -> Admitted` only happens via `POST /:id/bed-assignment`
(claiming a bed is what makes an admission real); `-> Discharged` only via
`POST /:id/discharge` (which also atomically frees the bed) — the generic
`PATCH /:id/status` endpoint cannot reach either directly, so a bed can
never end up silently occupied with no corresponding admission state, or
an admission silently discharged with its bed still marked Occupied.

**Bed assignment/transfer** — both use the same atomic conditional-claim
pattern established in Step 8 (`findOneAndUpdate({_id, status:'Available'},
{status:'Occupied', ...})`); a concurrent double-assignment loses the race
and gets `409`, never a double-booked bed. Transfer claims the new bed
*before* releasing the old one, with a compensating rollback (release the
new claim) if anything after that fails — the same "claim-then-release,
never the reverse" ordering Step 8 used for stock-changing writes, so a
failed transfer never leaves a patient bed-less.

**Nursing** (`/api/nursing/admissions/:admissionId/vitals`, `/notes`) uses
the *existing* `nursing` role and permissions — no new role was created.
`Vitals` is append-only (a mistaken reading gets a fresh corrected entry,
never edited in place — same principle as a locked lab/radiology result).
`NursingNote` reuses the amendment-snapshot pattern from
Consultation/LabOrder/RadiologyReport: an edit appends the prior content
to `amendments[]` and flips `status` to `Amended` rather than overwriting.

**Discharge** (`POST /:id/discharge`) is only reachable from `Active` or
`Discharge Requested`, and always releases the current bed assignment as
part of the same operation — never leaves a discharged admission's bed
marked Occupied.

## Billing

Billing stays deliberately read-only towards every clinical/pharmacy
module (§17-20): it never writes into `LabOrder`, `RadiologyRequest`, or
`MedicineIssue`. Every chargeable module is referenced, not modified.

**Money precision**: every monetary field is an integer in minor currency
units (paise for the default `INR`) — `subtotalMinor`, `taxAmountMinor`,
`totalMinor`, `paidAmountMinor`, `balanceMinor`, `unitPriceMinor`, etc.
The API contract itself uses these `*Minor` integer fields directly (a
billing operator sends `unitPriceMinor: 100000` for ₹1,000), so there is
never a float-parsing/rounding step at the request boundary — see
`utils/money.js`.

**Bill lifecycle** (`billStatus`) vs **payment status** (`paymentStatus`)
are two independent fields — see `config/billingStatus.js`:

```
billStatus:     Draft --[POST /:id/issue]--> Issued --[POST /:id/cancel]--> Cancelled
                                          \-[refund fully reverses paid]-> Refunded
paymentStatus:  Unpaid -> Partially Paid -> Paid   (always derived, never client-set)
```

A bill only ever accepts new payments while `Issued`. Cancellation is only
allowed with zero payments recorded (`paidAmountMinor === 0`) — a bill
that already collected money must go through the refund workflow first,
never straight to `Cancelled`.

**Server-side calculation** (`utils/money.js`): every line item's
`lineSubtotalMinor`/`lineTaxAmountMinor`/`lineTotalMinor`, and every
bill's `subtotalMinor`/`taxAmountMinor`/`discountAmountMinor`/
`totalMinor`, are always recomputed server-side from
`quantity`/`unitPriceMinor`/`taxRatePercent`/`discountType`/
`discountValue` — a client-sent `subtotalMinor`/`totalMinor`/etc. is
always silently discarded and overwritten (§35, tested explicitly).
Tax is the sum of each item's own line tax, computed independently of any
discount — a bill-level discount reduces the final payable total
directly, it can never be used to reduce the tax actually due.

**Discount authorization**: any `billing.create`/`billing.update` holder
can apply a routine discount; one exceeding
`DISCOUNT_AUTO_APPROVE_MAX_PERCENT` (10%) of the bill's subtotal
additionally requires `billing.discount` plus a reason — see
`billService.assertDiscountAuthorized`.

**Price snapshot** (§6): every bill item stores the price *used on that
bill* (`unitPriceMinor`, `taxRatePercent`) at creation time — never a live
reference to the service catalog or another module's current price.
Later changes to `BillingServiceCatalog.defaultPriceMinor` or a medicine's
issue price never retroactively change an existing bill.

**Payment workflow**: `POST /bills/:id/payments` uses a single
aggregation-pipeline `findOneAndUpdate` (`paidAmountMinor`,
`balanceMinor`, and `paymentStatus` all recomputed in one atomic
operation, guarded by `$expr` so the update only matches when the new
paid amount would not exceed `totalMinor`) — this is what makes
"payment greater than balance" and "two concurrent payments over-collect"
both structurally impossible without a multi-document transaction. Same
strategy as Steps 8/9's atomic conditional updates; see "Deviations"
below for why no `mongodb`-session transaction is used.

**Refunds** (§15): a refund is a `{amountMinor, reason, authorizedBy,
refundedAt}` row appended to the original `Payment.refunds[]` — the
original payment is never altered or deleted. `billing.refund` stays
admin-only by default (matches `AUTHORIZATION-MATRIX.md`'s 🔒 marker).

**Duplicate-charge prevention** (§30): a separate `BilledCharge`
collection with a unique `(sourceType, sourceId)` index is the DB-level
guarantee that the same lab order/radiology request/medicine issue can
never be billed twice — the unique-index insert is attempted *before* the
bill is ever mutated, so a duplicate attempt fails cleanly with `409`
before touching anything.

## Hospital Inventory

Non-pharmacy hospital assets/consumables/equipment — entirely separate
from Pharmacy Inventory (`Medicine`/`PharmacyBatch`, Step 8). Nothing in
this module references a medicine or batch, and Step 8 is untouched.

**Five quantity buckets, always summing to `quantity`**:
`availableQuantity` / `assignedQuantity` / `damagedQuantity` /
`maintenanceQuantity` / `retiredQuantity` — see
`config/hospitalInventoryStatus.js`. This single shape covers both a
bulk consumable (e.g. 200 bedsheets, `quantity` changes via stock-in/
stock-out) and an individually-tracked asset (e.g. one printer with a
serial number, `quantity === 1` and the single unit just moves between
buckets as it's assigned/damaged/retired). `status` is always *derived*
from the buckets (`deriveStatus()`), never set directly by a client.

**Every quantity-changing operation is one atomic, race-safe
`findOneAndUpdate`** guarded by a `$gte` filter on the source bucket —
the same strategy Pharmacy (Step 8) and Billing (Step 10) use, so
stock-out/assign/damage/etc. can never drive a bucket negative even
under concurrent requests, without needing a multi-document transaction
(`mongodb-memory-server`'s standalone test instance doesn't support
them — see "Deviations" below).

**Operations** (`services/hospitalInventoryService.js`), each creating
its own `HospitalInventoryTransaction` row (append-only history, never
edited):

| Operation | Bucket move | Permission |
|---|---|---|
| Stock in / out | `quantity`+`availableQuantity` | `hospital_inventory.movement` |
| Assign / Return | `available` ⇄ `assigned` | `hospital_inventory.movement` |
| Transfer | location/department only, no bucket change | `hospital_inventory.movement` |
| Damage | `available`/`assigned` → `damaged` | `hospital_inventory.manage` |
| Maintenance / Maintenance return | `→ maintenance →` `available`/`damaged` | `hospital_inventory.manage` |
| Retire | any bucket → `retired` | `hospital_inventory.manage` |
| Adjustment | signed correction to `available`+`quantity` | `hospital_inventory.adjust` |

A **Retired** item (single-unit asset whose one unit is in
`retiredQuantity`) rejects assign/stock-out/transfer/damage/maintenance —
only further retirement bookkeeping or a plain field edit
(`hospital_inventory.edit`) is allowed.

**Authorization**: `hospital_inventory.view`/`create`/`edit`/`movement`
already existed in the permission catalog (added ahead of time during
Step 9, unused until now); this step adds `hospital_inventory.manage`
(damage/maintenance/retirement) and `hospital_inventory.adjust`
(quantity corrections), both admin-only by default — day-to-day
stock-in/out/assign/transfer/return only needs `.movement`, already
granted to `nursing` by default from Step 9. No role beyond
admin/nursing gets any hospital-inventory access by default, per the task
brief's explicit "do NOT automatically give every hospital worker
inventory access."

## Tasks + Notifications

Operational work items, kept structurally separate from every clinical/
financial module (§1) — a task may optionally *reference* a patient/
visit/appointment/etc via `relatedEntityType`/`relatedEntityId` (and the
lightweight `patientId`/`visitId`/`appointmentId` pointers), but that
reference never grants access to the referenced record — every module
still enforces its own authorization independently (§12/§21, tested).

**No stored `OVERDUE` status** (§6): `isOverdue()`/`isDueSoon()` in
`config/taskStatus.js` always compute live from `status`+`dueAt` — a task
is overdue exactly when it isn't `COMPLETED`/`CANCELLED` and `dueAt` has
passed. This can never drift out of sync with the task's real status the
way a fifth stored enum value could.

**Task lifecycle**: `PENDING → IN_PROGRESS → COMPLETED`, with
`CANCELLED` reachable from either open state — each reached only through
its own dedicated endpoint (`/start`, `/complete`, `/cancel`), which also
stamps the matching server-side timestamp. No generic status-PATCH
endpoint exists (same "dedicated endpoint owns its side effects"
precedent as every prior step).

**Assignment vs. status change are different trust tiers**: starting/
completing your own task only needs `tasks.updateStatus` (granted to
every staff role by default, scoped to tasks assigned to you); assigning,
reassigning, and **cancelling** all need `tasks.assign` (admin-only by
default) — cancellation is grouped with assignment per §8's own listing
("assign, reassign, change priority, change due date, cancel"), so a
worker can't cancel their way out of assigned work.

**Row-level scoping** (§9/§22, no admin bypass for notifications): a
non-admin only ever sees tasks assigned to or created by them
(`assertCanAccessTask`); a notification is *always* scoped to its own
`recipientId` regardless of role — "Admin must not automatically have
access to another user's private notifications" (§16) is enforced
unconditionally, not just by default.

**Notification events** (§14): `TASK_ASSIGNED`/`TASK_REASSIGNED` (on
assign/reassign), `TASK_COMPLETED` (to the assigner, on complete),
`TASK_CANCELLED` (to the assignee, on cancel), plus `TASK_DUE_SOON`/
`TASK_OVERDUE` generated by `taskService.runDueSoonAndOverdueCheck()` —
see "Deviations" below for why that one is invoked on-demand rather than
by a scheduler.

**Comments** (`Task.comments[]`): append-only, pushed never edited —
same principle as every other module's history/amendment pattern.

## Audit Logs + Admin Controls

**Centralized audit persistence**: every one of the ~90 pre-existing
`auditLog(action, meta)` / `logger.info(meta, 'ACTION')` call sites
across every module now also writes to the `AuditLog` collection
(`services/auditService.js`) — done by swapping each file's local helper
definition/import for a shared one (`utils/auditLog.js`), with **zero
changes to any call site**. `AuditLog.action` is a plain string, not a
Mongo enum: with ~90 action strings already established before this step
began, hard-enumerating every one (and keeping it in lockstep with every
future module) is exactly the unnecessary infrastructure the task briefs
have repeatedly warned against — `config/auditActions.js` is the
reference catalog for new call sites, not a runtime allowlist.

**Redaction** (`auditService`'s `redact()`): every `metadata`/
`previousState`/`newState` value is deep-walked before being written —
any key matching `config/auditActions.js`'s `REDACTED_METADATA_KEYS`
(password, token, pin, cvv, ...) at any nesting depth is replaced with
`[redacted]`, and a bare JWT-shaped string value is caught even outside a
recognizably-named key. A caller can never accidentally leak a secret
into an audit record.

**Request context without threading `req` everywhere**
(`utils/requestContext.js`): an `AsyncLocalStorage`-backed helper, set by
`middleware/requestContext.js` right after `pino-http` (so `req.id`
exists), lets `auditService.record()` attach `ipAddress`/`userAgent`/
`requestId` to a record written deep inside a service call that only
ever receives `actor`/plain ids — no service function signature needed
to change.

**Immutability** (§5): no PATCH/DELETE route exists anywhere for
`AuditLog` — the only write path is `auditService.record()`, called
internally.

**Admin user management** (`/api/users/*`): almost entirely already
built in Step 2 (list/create/update/enable/disable/change-role/
change-permissions/reset-credentials, with self-protection against
changing your own role/permissions/status already in place). This step
adds: **last-active-admin protection** (`assertNotLastActiveAdmin` —
refuses to disable or demote the sole remaining active admin, whoever
the actor is), **user search** (`?q=` on name/email), and **explicit
permission-override reset** (`POST /:id/permissions/reset` — clears
`permissionOverrides` back to plain role defaults, vs. the existing
`PATCH /:id/permissions` which only adds/removes specific keys).

**Rate limiting** (§20): sensitive admin actions (status/role/permission
changes, credential reset) get their own `sensitiveAdminActionLimiter`
(`middleware/authRateLimiter.js`, keyed by the acting admin's user id) —
deliberately a separate, more generous budget than the login-guessing
limiter, since a legitimate admin doing a batch of user-management
changes needs far more than 10 requests per 15 minutes. Still reuses
`express-rate-limit`, no second framework.

**Admin dashboard** (`GET /api/admin/dashboard`, admin-only): user counts
(total/active/disabled/by-role/by-department) plus recent admin actions/
security events/failed logins pulled from `AuditLog` — operational
metrics only, capped small lists, no financial/clinical detail.

## Authentication flow

- **Access token**: short-lived JWT (`JWT_ACCESS_EXPIRES_IN`, default 15m),
  payload `{ sub: userId, role }` only — no permissions, no PII. Sent as
  `Authorization: Bearer <token>` and held in memory on the frontend once
  wired up (not `localStorage`), per `docs/backend/SECURITY.md`.
- **Refresh token**: opaque random string (not a JWT). Only its SHA-256 hash
  is stored server-side (`refreshTokens` collection, TTL-indexed so expired
  rows self-clean). Transported as an `httpOnly`, `SameSite=Strict` cookie
  scoped to `/api/auth` (also `Secure` when `NODE_ENV=production`) — see
  "Deviations from docs" for why `/api/auth` and not the narrower
  `/api/auth/refresh` `SECURITY.md` names. `POST /api/auth/refresh` rotates
  it — the old token is revoked and a new one issued every time.
- **Permissions are resolved per request**, not baked into the access
  token: `middleware/auth.js` reloads the user's current role, `isActive`,
  `staffStatus`, and `permissionOverrides` from the DB on every call. A
  permission grant, role change, or account disable takes effect on the
  user's very next request instead of waiting for the 15-minute token to
  expire.
- **Password hashing**: `bcryptjs` (pure-JS bcrypt, cost factor 12) — see
  "Deviations from docs" below for why `bcryptjs` instead of native
  `bcrypt`.

### Endpoints

| Method & route | Auth | Notes |
|---|---|---|
| `POST /api/auth/login` | none (rate-limited) | `{ identifier, password }` → `{ accessToken, user }` + refresh cookie |
| `POST /api/auth/refresh` | refresh cookie | Rotates the refresh token, returns a new access token |
| `POST /api/auth/logout` | access token | Revokes the current refresh token, `204` |
| `GET /api/auth/me` | access token | Current user + `effectivePermissions` |

## Role & permission model

Exactly the model in `docs/backend/AUTHORIZATION-MATRIX.md`:

```
effectivePermissions(user) = defaultPermissions(user.role)
                              ∪ user.permissionOverrides.add
                              − user.permissionOverrides.remove
```

- The full `resource.action` catalog and each role's default permission set
  live in code as the single source of truth:
  [`src/config/permissionCatalog.js`](src/config/permissionCatalog.js). The
  `permissions` and `roles` collections are seeded from that file
  (`npm run seed:reference`) so they're DB-queryable/admin-editable, but the
  file is what defines which keys are valid.
- **Privilege-escalation guards** (`src/services/userService.js`,
  `src/config/permissionCatalog.js`'s `PROTECTED_PREFIXES`):
  - `users.*` and `permissions.*` permission keys can never be granted to a
    non-admin user via `permissionOverrides.add` — enforced at the service
    layer, not just the route.
  - No user — including an admin — can change their **own** `role` or
    `permissionOverrides`. A second admin account must make that change.
  - Demoting a user away from `admin` strips any `users.*`/`permissions.*`
    overrides they were holding, in the same update.
  - `PATCH /api/permissions/roles/admin` cannot remove a protected
    permission from the admin role's defaults, even via a full replace.

### Endpoints

| Method & route | Permission | Notes |
|---|---|---|
| `GET /api/users` | `users.view` | `?role=&department=&status=&page=&limit=` |
| `GET /api/users/:id` | `users.view` | Includes `effectivePermissions` |
| `POST /api/users` | `users.create` | Admin-provisioned staff account, `tempPassword` set by the admin |
| `PATCH /api/users/:id` | `users.edit` | `name`/`department`/`designation`/`staffStatus` only — not role or permissions |
| `PATCH /api/users/:id/status` | `users.disable` | `{ isActive }`; disabling revokes all of that user's refresh tokens |
| `PATCH /api/users/:id/role` | `users.edit` + `permissions.manage` | Blocked on self |
| `PATCH /api/users/:id/permissions` | `permissions.manage` | `{ add: [...], remove: [...] }`; blocked on self; rejects protected keys for non-admin targets |
| `POST /api/users/:id/reset-credentials` | `users.edit` | Issues a one-time random temp password, revokes existing sessions |
| `GET /api/permissions` | `permissions.view` | Full permission catalog |
| `GET /api/permissions/roles` | `permissions.view` | Default permission matrix per role |
| `PATCH /api/permissions/roles/:role` | `permissions.manage` | Replaces a role's `defaultPermissions` |

## Security decisions

- **Brute force**: `POST /api/auth/login` has its own rate limiter keyed by
  `IP + identifier` (`LOGIN_RATE_LIMIT_MAX` per `LOGIN_RATE_LIMIT_WINDOW_MS`,
  default 10/15min), separate from the global per-IP limiter. In addition,
  an account locks itself out for `ACCOUNT_LOCKOUT_DURATION` (default 15m)
  after `ACCOUNT_LOCKOUT_MAX_ATTEMPTS` (default 5) consecutive failed
  logins, independent of which IP the attempts came from.
- **Generic errors**: wrong password and unknown identifier both return the
  same `401 "Invalid email/phone or password"` so the API never reveals
  whether an account exists. Disabled/suspended accounts return a distinct
  `403` — that's account *state*, not a credentials guess, and the person
  attempting to log in already knows their own identifier.
- **No password/token logging**: application logs (`pino`) never receive a
  password, tempPassword, PIN, or raw token — see the log calls in
  `src/services/authService.js` / `userService.js`, which log actor/target
  ids and action names only.
- **Response shaping**: `User.toJSON()` strips `passwordHash`, `pin`,
  `failedLoginAttempts`, and `lockUntil` unconditionally, so no code path —
  current or future — can accidentally leak them.

## Environment variables

See [`.env.example`](.env.example) for the full list with placeholders.
From Step 2: `LOGIN_RATE_LIMIT_*`, `ACCOUNT_LOCKOUT_*`, `JWT_ACCESS_SECRET`,
`JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`,
`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` (the last three read only by
`npm run seed:admin`).

**New in this step (Radiology / Firebase Storage)**:

| Variable | Required? | Notes |
|---|---|---|
| `FIREBASE_PROJECT_ID` | Only for file upload/access routes | `shafran-hospital-hms` for this deployment |
| `FIREBASE_CLIENT_EMAIL` | Only for file upload/access routes | From a Firebase service-account JSON — **never** committed |
| `FIREBASE_PRIVATE_KEY` | Only for file upload/access routes | From the same service-account JSON; `\n` sequences are converted to real newlines at load time |
| `FIREBASE_STORAGE_BUCKET` | Only for file upload/access routes | `shafran-hospital-hms.firebasestorage.app` |
| `MAX_RADIOLOGY_FILE_SIZE_MB` | No — defaults to `10` | Enforced both by `multer`'s own limit and a second explicit check |

None of the four `FIREBASE_*` variables are in `config/env.js`'s `required`
list — the server boots and every non-file route works with all four
unset. Only `POST /api/radiology/requests/:id/files` and
`GET /api/radiology/files/:fileId` fail, with a clear `503`, the first
time either is actually called without them configured (see "Radiology +
Firebase Storage" → "Firebase Storage" above).

**New in this step (Pharmacy)**: `PHARMACY_NEAR_EXPIRY_DAYS` (optional,
defaults to `90`) — the threshold used by the `Near Expiry` batch-status
computation.

## Deviations from `docs/backend/`

- **Refresh cookie `Path=/api/auth`, not `/api/auth/refresh`**:
  `SECURITY.md` names the narrower path. A cookie's `Path` attribute is
  matched by prefix, so a cookie scoped to `/api/auth/refresh` is never sent
  by the browser to `/api/auth/logout` (a sibling path, not a subpath) —
  logout would silently fail to revoke the session. Scoping to `/api/auth`
  keeps the cookie off every non-auth route (same practical effect the
  narrower path was going for) while actually letting logout work.
- **`bcryptjs` instead of `bcrypt`**: same algorithm (bcrypt, cost 12), pure
  JavaScript implementation instead of the native-binding package, to avoid
  requiring a C++ build toolchain in every environment this runs in
  (including this development machine). No behavioral difference for the
  app.
- **`department` is a free-text field, not a `departments` collection
  reference**: `DATABASE-SCHEMA.md` models `users.department` as
  `ref departments.code`, but the `departments` module (seed data, CRUD)
  isn't part of Authentication/Users/Roles/Permissions and hasn't been
  built yet. `department` is stored as plain text for now; switching it to
  a real reference is additive once that module exists — no data migration
  concern since it's a new field.
- **Error response shape**: this implementation kept Step 1's
  `{ success, data }` / `{ success, message, errors? }` shape (matching the
  Step 1 task brief) rather than `API-SPECIFICATION.md`'s
  `{ error: { code, message, fields? } }`. Both carry the same information;
  changing this later is a pure reshape, not a logic change.
- **`/api/permissions` surface** (`GET /`, `GET /roles`,
  `PATCH /roles/:role`) was added even though the Step 2 task brief's
  explicit endpoint list only named `/api/users/*` — `IMPLEMENTATION-PLAN.md`
  Phase 2 groups it with Users/Roles/Permissions ("Full `/api/users` and
  `/api/permissions` surface"), and an admin-editable role-default matrix is
  what "dynamic permissions" in the task brief's §4 requires to actually be
  admin-manageable rather than a fixed table in code.
- **MRN format `SH-YYYY-XXXXXX`, not `DATABASE-SCHEMA.md`'s `SH-000123`**:
  the Step 3 task brief explicitly specified the year-segmented format
  (`SH-2026-000125`) — followed as the more specific, more recent
  instruction. The counter is keyed per-year (`patient-mrn-<year>`) rather
  than as one never-resetting global sequence, since a year prefix on a
  monotonic counter that never resets would be redundant.
- **No separate `PatientAccount` model**: `ARCHITECTURE.md` §7 already
  models a patient's login as a `User` document with `role: "patient"` and
  a `patientId` reference (built in Step 2), not a distinct collection.
  Step 3's "Patient Account Creation" (§8 of the task brief) is implemented
  as that same `users` collection via `POST /api/auth/register-patient`
  (new patient + account together) and
  `POST /api/auth/register-patient/link` (account for an existing patient,
  ownership-verified) — introducing a second model would just duplicate
  what `patientId`/`userId` already express.
- **`primaryDoctorId`/`departmentCode` on `Patient` are unenforced
  forward-compatible fields**: `DATABASE-SCHEMA.md` refs a `doctors`
  collection and department codes that don't exist yet (Doctor is a Step 5+
  module; departments was already deferred in Step 2). Stored as an
  unvalidated `ObjectId`/free-text string respectively, same treatment as
  `users.department` in Step 2.
- **Row-level scoping for lab/pharmacist/radiology/nursing/billing is
  field-level only, not yet worklist-scoped** — see "Row-level
  authorization" above. This is a genuine gap against
  `AUTHORIZATION-MATRIX.md` §4, not a stylistic choice, and is called out
  here so it isn't mistaken for finished work.
- **`Appointment.doctorId`/`Visit.doctorId` reference `users` (`role:
  "doctor"`), not a separate `doctors` collection**: `DATABASE-SCHEMA.md`
  §7-8 refs `doctors`, but that collection (specialization, consultation
  fee, availability, doctors-with-no-login) is genuinely Step 5+ scope,
  and Step 4 explicitly excludes Doctor/Consultation. Referencing `users`
  instead of leaving an unenforced dangling id (the treatment given to
  `Patient.primaryDoctorId`) means `doctorId` can actually be validated —
  appointment creation rejects a `doctorId` that doesn't resolve to an
  active user with `role: "doctor"`. Doctors who exist for
  scheduling/reference only and never log in (mentioned in
  `DATABASE-SCHEMA.md` §5) aren't representable until the `doctors` module
  adds them.
- **Per-patient `visitNumber` is additive to, not a replacement for,
  `DATABASE-SCHEMA.md`'s `visitNo`**: the schema doc defines only a global
  `VIS-000123` business id. The Step 4 task brief separately, explicitly
  requires a sequential number *per patient* ("Visit #1, #2, #3" for that
  patient) — both are stored; `visitNo` for the global/display id, matching
  the "SH-000123-family styling" running through the app.
- **`Visit.appointmentId` carries a unique sparse index not specified in
  `DATABASE-SCHEMA.md`**: added as a second, DB-level guarantee (beyond
  the idempotent "return the existing visit" check in
  `visitService.createOrGetVisitForAppointment`) that the same appointment
  can never open two visits, including under concurrent check-in requests
  — directly serving the task brief's §12 requirement.
- **Appointment conflict index uses a derived `isActiveSlot` boolean, not
  a `status: { $in: [...] }` partial-index filter**: MongoDB partial-index
  filter expressions only support a small operator set (equality,
  `$exists`, comparisons) — `$in`/`$or` aren't allowed, so "status is one
  of these five values" can't be expressed directly. `isActiveSlot` is
  recomputed from `status` on every save via a `pre('validate')` hook
  purely so the partial unique index has an equality-comparable field to
  filter on; it isn't a task-brief field, just an implementation detail of
  the DB-level conflict guard described in "Conflict detection" above.
- **Mongoose's `sanitizeFilter` global option was removed from
  `src/config/db.js`** (it was enabled in Step 1). It sanitizes any
  operator-shaped object (`{ $gte, $lte }`, `{ $in }`, ...) found anywhere
  in a query filter unless individually wrapped in `mongoose.trusted()` —
  including ones this codebase's own services construct from
  already-validated input (the appointment date-range filter, a
  `Visit._id: { $in: [...] }` batch lookup), which broke those legitimate
  queries outright (discovered via this step's own test suite). Removing
  it doesn't reduce injection protection: `express-mongo-sanitize` already
  strips any `$`/`.`-prefixed key from `req.body`/`req.query`/`req.params`
  before a request reaches a service, and every field is additionally
  type/shape-validated by zod, so no attacker-controlled value can reach a
  query builder as a raw operator object in the first place —
  `sanitizeFilter` was redundant defense-in-depth that started actively
  breaking legitimate functionality once real range/`$in` queries were
  introduced.
- **Consultation status `Draft → In Progress → Finalized → Amended`, not
  `DATABASE-SCHEMA.md`'s `Draft, Completed`**: the Step 5 task brief
  explicitly specifies this richer workflow with hard write-protection
  once finalized and an explicit amendment mechanism, which the simpler
  two-state model doesn't express at all. Followed as the more specific,
  more recent instruction, the same reasoning as the appointment status
  workflow and MRN format deviations in earlier steps.
- **`consultations.finalize` added to the permission catalog**, covering
  both finalize *and* amend, rather than the task brief's suggested
  separate `consultations.finalize`/`consultations.amend`. The task brief
  also says to "use the actual permission naming convention already
  defined" — `AUTHORIZATION-MATRIX.md` only ever defines `consultations.
  view/create/edit`, no finalize/amend at all, and Step 2 already
  established the pattern of a single higher-trust "terminal action" key
  per resource (`lab.verify`, `radiology.verify`) rather than one key per
  fine-grained action. One key requiring amend to be at least as
  privileged as finalize (rather than two independently grantable keys)
  is the smaller, more consistent addition to that existing pattern.
- **Amendment history is stored as an embedded array on the `Consultation`
  itself** (`amendments[]`, each with `amendedBy`/`amendedAt`/`reason`/
  `previousValues`), not a separate collection. The task brief explicitly
  frames amendment support as a foundation ("If the full amendment
  workflow is not required at this stage, implement only the necessary
  foundation and document the limitation") — this preserves every
  required piece of data (who, when, what changed, why, and the original
  value) without a new top-level collection the task brief didn't ask
  for. A dedicated `amendments` collection (useful once cross-consultation
  amendment reporting/audit views are needed) is additive later, not a
  migration, since the same fields would carry over.
- **No separate `followUps` collection**: `IMPLEMENTATION-PLAN.md` groups
  `followUps` (a queryable collection "created from a consultation's
  followUpDate") into this phase, but the Step 5 task brief's own §17
  only asks for follow-up *fields on the consultation*
  (`followUpRequired`/`followUpDate`/`followUpInstructions` — all
  present) and explicitly excludes Tasks/Notifications, which is what a
  cross-patient "upcoming follow-ups" query would actually serve. Adding
  the collection now with no consumer would be exactly the kind of
  premature module reach the task brief repeatedly warns against; it's a
  straightforward addition once a real caller (a follow-up worklist,
  Tasks/Notifications) needs it.
- **`Consultation.doctorId`/`Diagnosis.doctorId` reference `users`, not a
  separate `doctors` collection** — identical reasoning and identical
  treatment to `Appointment.doctorId`/`Visit.doctorId` in Step 4.
- **Lab order status adds `Report Ready` and multi-test `tests[]`, beyond
  `DATABASE-SCHEMA.md` §11's `Pending, Sample Collected, Testing, Result
  Entered, Verified, Cancelled` + single `test: String`**: the Step 6 task
  brief's own workflow diagram explicitly includes `Report Ready` as a
  distinct stage and explicitly requires "multiple tests within a single
  Lab Order" as structured subdocuments, not one test per order. Followed
  as the more specific, more recent instruction — same reasoning as every
  prior step's status-workflow deviations.
- **`Verified` and `Report Ready` are set in the same `PATCH :id/verify`
  call**, not two separate transitions: nothing in the task brief
  describes an action that happens *between* a lab verifying a result and
  that report becoming ready — §9 frames "Report Ready" as the natural
  publication of a just-verified result, not a separately human-gated
  step. Both `verifiedAt` and `reportReadyAt` are still stamped as
  distinct fields (so "when was it verified" vs. "when did the report
  publish" stay independently queryable), just simultaneously. Splitting
  this into two endpoints/permissions is additive later if a real need for
  a gap between them ever appears.
- **`lab.manage` added to the permission catalog**, scoped to test-catalog
  CRUD only — `AUTHORIZATION-MATRIX.md` has no catalog-management
  permission for any resource type by that name; `lab.manage` mirrors the
  existing `settings.manage`/`permissions.manage` "resource.manage for
  admin-only catalog control" pattern rather than the task brief's
  suggested `lab.test.manage`, keeping the one-key-per-catalog-action
  convention already used elsewhere in this codebase.
- **Correction/amendment foundation for verified lab results is an
  embedded `corrections[]` array on `LabOrder`**, not a separate
  collection — identical reasoning to `Consultation.amendments[]` in
  Step 5: the task brief explicitly frames this as a foundation ("If the
  full amendment workflow is not required at this stage, implement only
  the minimum safe foundation"), and every required field (who, when,
  what changed, why, and the pre-correction snapshot) is preserved without
  a new top-level collection nothing yet consumes independently.
- **Radiology status adds `Report Entered`/`File Uploaded`/`Doctor Review`
  stages, beyond `DATABASE-SCHEMA.md` §12's `Pending, Scheduled, In
  Progress, Report Pending, Verified, Cancelled`**: the Step 7 task
  brief's own workflow diagram explicitly names each of these as a
  distinct stage. Followed as the more specific, more recent instruction —
  same reasoning as every prior step's status-workflow deviations
  (Appointments, Lab, Consultation).
- **`Verified` and `Completed` are set in the same `PATCH :id/verify`
  call**, not two separate transitions — identical simplification and
  identical reasoning to Lab's `Verified`/`Report Ready` merge in Step 6:
  nothing in the task brief describes an action that happens *between*
  verification and the study being complete. `verifiedAt` (on the report)
  stays independently queryable from the request's own completion.
- **`radiology.manage` added to the permission catalog**, scoped to
  study-catalog CRUD only — mirrors `lab.manage`'s introduction in Step 6
  and the pre-existing `settings.manage`/`permissions.manage` pattern,
  rather than the task brief's suggested `radiology.catalog.manage`.
- **File access is namespaced under `/api/radiology/files/:fileId`, not
  a generic `/api/files/:id/url`**: `API-SPECIFICATION.md` defines a
  generic `/api/files` surface (`POST /`, `GET /:id/url`, `DELETE /:id`)
  intended to be shared across future modules (lab attachments, general
  patient documents). The Step 7 task brief's own endpoint list (§14/§19)
  consistently and explicitly asks for `GET /api/radiology/files/:fileId`
  instead. Implemented exactly as the task brief specifies; a shared
  `/api/files` surface remains additive later, once a second module (e.g.
  Lab, which shipped without file attachments in Step 6 by design) needs
  the same signed-URL flow docs describe generically.
- **No `DELETE` endpoint for files in this step**: the task brief frames
  deletion as explicitly deferred scope ("If replacement/deletion is
  required... implement only the minimum safe foundation") and its own
  endpoint list (§19) never lists one. The foundation is in place — every
  `File` document has a `status` field (`Active`/`Deleted`) ready for a
  future soft/hard-delete endpoint — but no route exposes it yet, so
  there's nothing to accidentally under-protect for a verified report's
  attachments.
- **Correction/amendment foundation for radiology reports is an embedded
  `corrections[]` array on `RadiologyReport`**, identical reasoning and
  identical shape to `LabOrder.corrections[]` (Step 6) and
  `Consultation.amendments[]` (Step 5).
- **`multer@2.x` instead of the commonly-suggested `1.x` line**: `1.x` has
  known, npm-flagged vulnerabilities; `2.x` is the maintained line with no
  API change relevant to this codebase's usage (`memoryStorage()` +
  `.single('file')`).
- **A `qs` version override (`"overrides": { "qs": "^6.16.0" }`) was added
  to `package.json`**: Express 4's own dependency tree pins an older `qs`
  with a moderate-severity advisory (array-limit bypass / ReDoS). The
  override forces the patched version across every transitive dependent
  without needing an Express major-version bump.
- **Known residual dependency risk, left unresolved**: `firebase-admin`
  12.x's own transitive Google Cloud SDK dependencies (`gaxios`,
  `google-gax`, `teeny-request`, `@google-cloud/storage`) pin a `uuid`
  version with a moderate-severity advisory (a missing buffer bounds
  check in `v3`/`v5`/`v6` generation when a pre-allocated buffer is
  passed in). Fully resolving it requires `firebase-admin` v14, a
  two-major-version jump this step didn't attempt to validate compatibility
  for given the scope already covered. This code never calls the affected
  `uuid` functions directly (`generateFileId()` uses `crypto.randomUUID()`
  instead) — the exposure is confined to `firebase-admin`'s own internals,
  not anything this application's request handling reaches.
- **Prescription status `Draft → Finalized → Partially Dispensed →
  Dispensed (→ Cancelled)`, not `DATABASE-SCHEMA.md`'s `Pending,
  Partially Issued, Issued, Cancelled`**: the Step 8 task brief explicitly
  names this workflow, including the `Draft` stage and explicit
  finalization step the schema doc doesn't have. Same reasoning as every
  prior step's status-workflow deviations.
- **Four new permissions**: `pharmacy.prescriptions.edit`,
  `pharmacy.prescriptions.finalize`, `pharmacy.inventory.adjust`,
  `pharmacy.issue.return`. `AUTHORIZATION-MATRIX.md`'s existing catalog
  only has `pharmacy.prescriptions.view/create/issue` and
  `pharmacy.inventory.view/add/edit` — no edit-before-finalize step, no
  finalize gate, no distinct higher-trust adjustment/return action. These
  four fill exactly those gaps, following the same "one key per genuinely
  distinct sensitive action" convention already used for
  `consultations.finalize` (Step 5), `lab.manage` (Step 6), and
  `radiology.manage` (Step 7) — not the task brief's own suggested longer
  list (`pharmacy.prescription.update`, `pharmacy.inventory.stock_in`,
  `pharmacy.issue.view`, `pharmacy.issue.create`, ...), most of which
  either duplicate an existing key's job (`.create`/`.issue` already exist
  and already gate issue view/create in practice) or don't correspond to
  an action this step actually exposes as its own endpoint.
- **No MongoDB multi-document transactions for dispensing** — the task
  brief explicitly allows this ("If transactions cannot be used in the
  current local setup, implement a safe strategy and clearly document
  it"). `mongodb-memory-server`'s default standalone (non-replica-set)
  instance, used for this project's entire automated test suite, doesn't
  support them; production MongoDB Atlas does, but building against an
  API this environment can't exercise wasn't worth the risk of shipping
  untested transaction code. Instead, every stock-changing write is an
  atomic single-document conditional update
  (`findOneAndUpdate({ remainingQuantity: { $gte: n } }, { $inc: ... })`)
  — the actual critical invariant (stock never goes negative, even
  concurrently) is fully guaranteed by MongoDB's own single-document
  atomicity, independent of multi-document transactions. The much
  lower-severity residual risk — a `MedicineIssue`/`Prescription` save
  failing *after* batch stock was already decremented — is handled by a
  best-effort compensating rollback (`medicineIssueService.compensate()`)
  that adds the consumed units back, rather than a true transactional
  abort. Documented here rather than silently accepted.
- **Batch selection is always FEFO, server-driven — the client cannot
  choose a batch**, unlike `API-SPECIFICATION.md`'s `POST
  /prescriptions/:id/issue` body shape (`{ items: [{ medicationId, batch,
  quantity }] }`), which lets the caller name a batch directly. The Step 8
  task brief is explicit and repeated on this point (§12: "Prefer FEFO
  unless business rules specify otherwise"; §26 lists `batchId
  manipulation` among the attacks to prevent) — followed as the more
  specific, more recent instruction. `POST /api/pharmacy/issues` therefore
  only accepts `{ medicineId, quantity }` per line.
- **"Low Stock" is computed from the parent `Medicine`'s aggregate
  `totalQuantity`/`minStock`, not `PharmacyBatch`'s own `minStock`
  field** (which still exists per §8's field list, but is otherwise
  unused by the status computation) — see "Expiry & low-stock status"
  above for the reasoning. This was actually a bug caught by this step's
  own test suite: the first implementation compared a batch's quantity to
  its own near-always-zero `minStock` and never reported "Low Stock" at
  all; fixed to use the medicine-level aggregate, which is what "do we
  have enough of this medicine" actually means.
- **No prescription cancellation endpoint**: `API-SPECIFICATION.md`/the
  task brief's own status list both permit a `Cancelled` state, but no
  endpoint to reach it is in the Step 8 task brief's required API surface
  (§21 lists only view/create/update/finalize). The dispensing endpoint
  already rejects a `Cancelled` prescription regardless of how it got
  there (tested), so the safety property holds; exposing the transition
  itself is additive later.
- **Medicine return is a ledger-only foundation, deliberately not wired to
  restock** — the task brief's §30 explicitly warns against automatic
  restocking ("if business rules later require inspection"). `POST
  /api/pharmacy/issues/return` validates against the original issue
  (quantity net of prior returns) and records a `RETURN` transaction for
  audit/reporting; an administrator restocks after inspection via the
  already-built `pharmacy.inventory.adjust` action, kept as two distinct,
  separately-authorized steps rather than one endpoint doing both.
- **`doctor` was missing `ipd.view` from Step 2's default set despite
  `AUTHORIZATION-MATRIX.md` always specifying it** — a Step 2 gap that had
  no observable effect until Step 9 (IPD/Nursing) became the first module
  to actually depend on it. Corrected in `permissionCatalog.js`.
- **Richer Ward/Room/Bed/BedAssignment model, not `DATABASE-SCHEMA.md`
  §15's simpler `wards` + `beds`(room as a string field)**: the Step 9
  task brief explicitly asks for a 3-tier Ward/Room/Bed catalog and an
  assignment-history collection ("keep assignment history... do not
  simply set bed status without maintaining history") — followed as the
  more specific, more recent instruction, same precedent as every prior
  step's status-workflow/field deviations. `Bed.status` /
  `Bed.currentAdmissionId` and `Admission.currentBed*` remain as
  denormalized fast-read caches of "whichever `BedAssignment` row is
  currently Active," matching the spirit of the schema doc's
  `beds.currentAdmissionId` field.
- **Admission status is `Requested / Admitted / Active / Discharge
  Requested / Discharged / Cancelled`, not the schema doc's `Admitted /
  Discharged / Transferred`**: the Step 9 task brief spells out this exact
  workflow by name. `Transferred` is deliberately *not* a status value —
  a transfer changes which `BedAssignment`/bed is current without
  changing the admission's overall state (normally staying `Active`
  throughout), avoiding a status value that would have to be immediately
  reverted back to `Active` after every transfer.
- **Three new permissions**: `ipd.notes.edit`, `ipd.manage` (plus the
  correction above). `AUTHORIZATION-MATRIX.md`'s existing `ipd.*` catalog
  has no distinct key for amending a nursing note (only `.notes.create`)
  or for managing the ward/room/bed catalog — same "one key per genuinely
  distinct sensitive action" convention as every prior step.
  `ipd.notes.edit` was added to `nursing`'s defaults (the role that
  creates notes is the role that can amend them, matching the
  Consultation/LabOrder amendment precedent); `ipd.manage` was **not**
  added to `nursing`'s defaults — catalog management (creating wards,
  rooms, beds) is treated as an admin-level configuration action, not a
  day-to-day ward-staff one, so only `admin` holds it by default.
- **IPD admission opens its own `Visit(type:'IPD')`** rather than
  requiring one to pre-exist — there is no "check-in" step for IPD the
  way OPD has appointment check-in. `visitService.createVisitForAdmission`
  mirrors `createOrGetVisitForAppointment`'s `visitNo`/`visitNumber`
  generation but always creates (never reuses), and is only ever called
  from `admissionService.createAdmission`. This is exactly what Step 4's
  design notes flagged as the pending "other half" of the visit
  architecture.
- **Bed assignment is a separate step from admission creation**, not a
  field supplied on `POST /admissions`: `POST /:id/bed-assignment` is its
  own endpoint per the task brief's explicit API list. An admission is
  created in `Requested` status with no bed; it only becomes `Admitted`
  once a bed claim succeeds — this is also why `assignBed`/`transferAdmission`
  are the only two places a bed's occupancy ever changes, keeping the
  "no double-booking" atomic-claim logic in exactly one place.
- **Patient role has no `ipd.*` permissions** (matches
  `AUTHORIZATION-MATRIX.md`, which leaves every `ipd.*` column blank for
  `patient`), so a patient's own admissions are not yet visible through
  this API. Row-level ownership scoping for patients
  (`assertCanAccessAdmission`) is still implemented in the service layer,
  as forward-compatible defense-in-depth for whenever patient IPD
  visibility is added — but is unreachable today since the permission
  gate denies first (`403`, not `404`), consistent with every other
  clinical module's authorization ordering.
- **Bill lifecycle status split into two independent fields
  (`billStatus` and `paymentStatus`)**, not `DATABASE-SCHEMA.md` §16's
  single `status` enum (`Unpaid, Partially Paid, Paid`): the Step 10 task
  brief explicitly lists both as separate model fields and separately
  describes a lifecycle workflow (Draft/Issued/Cancelled/Refunded)
  distinct from a payment-progress workflow. Followed as the more
  specific, more recent instruction — same precedent as every prior
  step's status-workflow deviations.
- **Six new permissions**: `billing.update`, `billing.issue`,
  `billing.cancel`, `billing.discount`, `billing.manage` (plus renaming
  `billing.create`'s description to cover draft editing).
  `AUTHORIZATION-MATRIX.md`'s existing `billing.*` catalog only has
  `view/create/payment/refund` — no distinct key for editing an issued
  bill, issuing a draft, cancelling, an above-threshold discount, or
  catalog management. Same "one key per genuinely distinct sensitive
  action" convention as every prior step.  `billing.discount` and
  `billing.manage` stay admin-only by default, alongside the existing
  `billing.refund` — an admin can grant any of them to a trusted billing
  user via `permissionOverrides.add`. `billing.update`/`billing.issue`/
  `billing.cancel` *are* granted to the `billing` role by default (they
  are the role's core day-to-day workflow, unlike the three admin-only
  ones).
- **Integer minor-unit (`*Minor`) monetary fields throughout, not the
  plain `Number` fields `DATABASE-SCHEMA.md` §16 shows**: the task brief
  explicitly asks to "avoid floating-point precision errors" and "prefer
  integer minor units where appropriate" — followed literally. Every
  monetary field in the request/response contract is an integer (paise),
  never a float.
- **Bill number format `SH-BILL-000001`, not `DATABASE-SCHEMA.md`'s
  `BILL-000123`**: the Step 10 task brief's own example
  (`SH-BILL-2026-000001`) uses an `SH-BILL-` prefix; the year segment was
  dropped (unlike Patient MRN's `SH-YYYY-XXXXXX`) since the brief frames
  it as one illustrative example ("or the exact format defined in the
  project documentation") rather than a hard requirement, and a flat
  global counter is simpler while remaining fully unique/concurrency-safe.
- **A `BilledCharge` side-table for duplicate-charge prevention, not a
  field written onto the source record** (`LabOrder`/`RadiologyRequest`/
  `MedicineIssue`): the task brief explicitly warns "do NOT modify these
  modules unnecessarily." A separate collection with a unique
  `(sourceType, sourceId)` compound index gives the same DB-level
  duplicate-prevention guarantee without Billing ever writing into
  another module's schema.
- **No per-item discount, only one bill-level discount**: `DATABASE-SCHEMA.md`
  §16 shows a single `discount` field on the bill, and the Step 10 task
  brief's own worked example (§17) also applies discount/tax once, at the
  bill level, after all line items are summed. A per-item `taxRatePercent`
  is still supported (different services legitimately have different tax
  treatments), but discount is bill-level only — avoids the ambiguity of
  reconciling a per-line discount against a possible *second* bill-level
  discount on the same items.
- **No step-up re-authentication (PIN/`freshUntil`) for
  `billing.payment`/`billing.refund`**: `SECURITY.md` §Billing security
  and `API-SPECIFICATION.md` both describe a short-lived elevated-session
  requirement for these actions, mirroring the frontend's existing
  `BillingLockOverlay.jsx`. The Step 10 task brief itself never mentions
  PIN/re-auth/`freshUntil` and only says "Use Step 2 authorization" —
  this is a genuine, called-out gap against the security doc, not a
  stylistic choice, tracked here so it isn't mistaken for finished work.
  `users.pin` already exists on the `User` model (stubbed in Step 2) for
  when this is built.
- **No MongoDB multi-document transactions for payment
  recording/refunds** — same accepted strategy and reasoning as Step 8's
  pharmacy dispensing: `mongodb-memory-server`'s standalone test instance
  doesn't support them, and the actual critical invariant (a bill's
  `paidAmountMinor` never exceeds `totalMinor`, even under concurrent
  payment requests) is fully guaranteed by a single atomic
  aggregation-pipeline `findOneAndUpdate` with an `$expr` guard — no
  multi-document atomicity is actually required for that invariant. The
  lower-severity residual risk (the `Payment` document itself failing to
  save *after* the bill's `paidAmountMinor` was already incremented) is
  handled by a best-effort compensating reversal, matching the pattern
  used in Steps 8 and 9.
- **Hospital Inventory has no dedicated section in
  `docs/backend/DATABASE-SCHEMA.md`** — the Step 11 task brief is the
  sole source for this module's shape (a `hospital_inventory.*`
  permission stub already existed in the catalog from Step 9, unused
  until now, confirming the module was anticipated but never
  specified). The five-bucket quantity model
  (`available/assigned/damaged/maintenance/retired`), the item-code
  format `SH-INV-000001`, and integer minor-unit pricing all follow the
  same conventions established in Steps 8-10 for consistency, since no
  doc defines an alternative.
- **Two new permissions**: `hospital_inventory.manage` (damage/
  maintenance/retirement) and `hospital_inventory.adjust` (quantity
  corrections) — the existing catalog only had `view/create/edit/
  movement`. Same "one key per genuinely distinct sensitive action"
  convention as every prior step; both stay admin-only by default per
  the brief's explicit emphasis on restricting inventory access.
- **`TRANSFER` changes only location/department metadata, never a
  quantity bucket** — the brief's operation list separates Assign,
  Transfer, and Return as three distinct actions, but only Assign/Return
  make sense as bucket moves (available ⇄ assigned); a "transfer"
  between hospital areas is modeled as moving the item's `location`/
  `department` fields, informational-only for bulk consumables that
  don't track sub-location per unit — documented rather than building a
  per-unit location model the brief doesn't ask for.
- **`AuditLog.action` is a plain string, not a Mongo enum** — with ~90
  distinct action strings already established across every module before
  Step 13 began, and every future module adding more, hard-enumerating
  the full set (and keeping it in permanent lockstep with every service
  file) is exactly the kind of unnecessary infrastructure the task
  briefs have repeatedly warned against. `config/auditActions.js` is a
  reference catalog for *new* call sites (auth, admin user-management,
  audit access itself), not a runtime-enforced allowlist against every
  existing one.
- **No new permissions for Audit/Admin Dashboard** — `audit.view` already
  existed in the permission catalog (added ahead of time back in Step 2,
  unused until this step), admin-only by default exactly as §7 asks.
- **Admin dashboard is a new route, not folded into `/api/users` or
  `/api/audit`** (`GET /api/admin/dashboard`) — it blends operational
  user-count aggregates with a recent-security-events feed pulled from
  `AuditLog`, which is a distinct combined view neither existing
  resource's endpoint list was a natural fit for.
- **A separate, more generous rate limit for sensitive admin actions**
  (`adminActionRateLimit`, default 60/15min, vs. `loginRateLimit`'s
  10/15min) — reusing the login-specific limiter's tight budget for
  admin status/role/permission-change/credential-reset actions would
  make routine batch admin work (e.g. onboarding several staff accounts
  in one session) trip a "too many requests" error under completely
  legitimate use. Still `express-rate-limit`, no second framework, per
  §20's explicit instruction.
- **AsyncLocalStorage-based request context, not `req` threaded through
  every service call** (`utils/requestContext.js`) — lets
  `auditService.record()` attach `ipAddress`/`userAgent`/`requestId` to
  a record written deep inside a service function that only ever
  receives `actor`/plain ids, without changing any of those ~90 existing
  function signatures. Purely additive/best-effort: a context-less call
  (a seed script, a test that bypasses the middleware) just omits those
  three fields, never errors.
- **No permanent `OVERDUE` task status** — per Step 12's own explicit
  instruction ("do not necessarily create a permanent OVERDUE status ...
  a task can be considered overdue when status is not
  COMPLETED/CANCELLED AND dueAt is in the past"), overdue/due-soon are
  always computed live (`config/taskStatus.js`'s `isOverdue()`/
  `isDueSoon()`), never stored.
- **No scheduler/cron for due-soon/overdue notifications** — no job
  infrastructure exists anywhere in this codebase. Per §15's own
  guidance ("create a clean service/function boundary so scheduled
  processing can be added later ... do not add unnecessary
  infrastructure in this step"), `taskService.runDueSoonAndOverdueCheck()`
  is a plain exported function, invoked today via a dedicated admin-only
  endpoint (`POST /api/tasks/run-due-check`) rather than automatically —
  a future cron/queue can call the same function with zero Task-model
  changes. Notifications are deduped per (taskId, type) so repeated
  manual runs never spam the same overdue task twice.
- **No new permissions for Tasks/Notifications** — `tasks.view/create/
  assign/edit/updateStatus/comment` and `notifications.view` already
  existed in the permission catalog (added ahead of time back in Step 2,
  unused until this step), and already matched this step's needs almost
  exactly: `tasks.assign` covers both assign *and* reassign *and* cancel
  (grouped per §8); `tasks.updateStatus` covers both start *and*
  complete; `tasks.view` is inherently the row-scoped "my tasks" view for
  every non-admin role, so no separate `tasks.view_all` key was needed —
  `admin`'s existing full permission set already implies it.
- **`z.coerce.boolean()` avoided for query-string booleans**: Zod's
  `.coerce.boolean()` does a plain `Boolean(value)` on the raw query
  string, so `?isRead=false` coerces to `true` (any non-empty string is
  truthy) — a real bug, caught by this step's own notification tests.
  Fixed locally in `task.validator.js`/`notification.validator.js` via an
  explicit `z.enum(['true','false']).transform(...)` helper. Other
  modules' pre-existing `z.coerce.boolean()` query filters (e.g.
  `isActive`) share the same latent issue but were out of scope for this
  step to touch — noted here rather than silently left undocumented.
- **Step 14 (Frontend API Integration) additions** — two small,
  deliberately minimal backend additions made only because the existing
  frontend genuinely couldn't be wired up without them, not a general
  redesign of any Step 1-13 module:
  - **`GET /api/appointments/doctors`**: a minimal staff directory
    (`{_id, name, department, designation}` for active `role: 'doctor'`
    users) gated by `appointments.view` rather than the far more
    sensitive `users.view` — needed so a receptionist/patient booking UI
    can populate a doctor picker at all, since neither role holds
    `users.view` and `/api/users` (Step 13) was never meant to be a
    public staff directory.
  - **Opt-in `?populate=true` on `GET /api/appointments`**: resolves
    `patientId`/`doctorId` into `{_id, name, mrn/department}` for
    display, purely a read convenience so a list UI doesn't have to
    resolve bare ObjectIds into names itself (N+1 lookups, or fetching
    entire collections). Explicitly **off by default** — the response
    shape for every existing caller (including Step 4's own test suite)
    is completely unchanged unless a caller asks for it; mutation
    endpoints (create/reschedule/status-update) were deliberately left
    unpopulated to keep this a pure additive, backward-compatible change
    rather than touching the established API contract.
