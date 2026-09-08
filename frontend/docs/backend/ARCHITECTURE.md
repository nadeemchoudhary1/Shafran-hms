# Shafran HMS — Backend Architecture

Status: design only, nothing in this document has been implemented yet.
Scope: production backend for the existing React frontend demo.

## 1. Inspection summary

The existing app (`src/`) is a frontend-only demo: one in-memory reducer
(`src/demo/store/reducer.js`) mirrored to `localStorage`, seeded by
`src/demo/store/seed.js`, driven entirely through `useActions()`
(`src/demo/store/actions.js`). There is no `docs/MASTER-BLUEPRINT.md` and no
other requirements document in the repository or its git history — code
comments across the demo (`// see blueprint §…`) reference a document that no
longer exists. This document, and the rest of `docs/backend/`, therefore treat
**the working frontend implementation as the specification**, per the task
instructions. Any point where the implementation is ambiguous or where the
brief in the task prompt asks for something the frontend doesn't do yet is
called out explicitly in [§8 Conflicts, gaps and assumptions](#8-conflicts-gaps-and-assumptions).

Confirmed from the code:

- **10 roles**, fixed set: `admin`, `receptionist`, `doctor`, `lab`,
  `pharmacist`, `radiology`, `nursing`, `billing`, `worker`, `patient`
  (`src/utils/permissions.js`, `src/demo/data/users.js`, `src/components/navConfig.js`).
- **Authorization today is role-only**: `RequireRole` (`src/components/RequireRole.jsx`)
  checks `currentUser.role === role` and nothing else. There is no concept of
  per-user permission overrides anywhere in the frontend yet — this is new
  ground the backend has to lay, with the frontend catching up later.
- **Patient vs. user account are already conceptually separate**: reception
  creates a `patients` record with no login; patient self-registration
  (`src/pages/PatientRegister.jsx`) creates a `patients` record *and* a
  separate `accounts` entry carrying credentials, linked by `patientId`. The
  UI actively searches for a duplicate patient by phone/email before creating
  a new MRN, and offers "Use Existing Patient" vs. "Create New Profile
  Anyway" (`src/components/PatientSearchOrRegister.jsx`,
  `src/pages/PatientRegister.jsx`). The backend design in §7 formalizes this.
- **"Visit" is a derived view, not a stored collection**: `src/utils/visits.js`
  builds a visit by walking Appointment → Consultation → LabOrders → LabReports
  → Prescriptions → MedicineIssues for one `appointmentId`, 1:1. Production
  needs a real `visits` collection (see [§9](#9-patientvisit-architecture) and
  [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md)) because IPD admissions and
  walk-ins need a visit that isn't anchored to an appointment.
- **Every mutating reducer branch appends an audit entry and, often, a
  notification** (`pushAudit`/`pushNotification` in `reducer.js`). This is
  the pattern the backend audit/notification services formalize.
- **Billing already anticipates step-up auth**: the billing user seed record
  carries a `pin` field distinct from `password`
  (`src/demo/data/users.js`), and `BillingLockOverlay.jsx` accepts either to
  unlock after the 5-minute client-side inactivity timer
  (`src/hooks/useInactivityLock.js`). Today the check is client-side only;
  §11 of [SECURITY.md](SECURITY.md) makes it real.
- **File uploads already go through one seam**: `src/services/fileStorage.js`
  wraps `uploadFile`/`getFileUrl` around `FileReader`/data-URLs specifically
  so it can be swapped for Firebase Storage without touching call sites. The
  backend design in [FILE-STORAGE.md](FILE-STORAGE.md) is the other half of
  that seam.
- **Pharmacy inventory and hospital (asset) inventory are deliberately
  separate** (`src/demo/data/inventory.js` vs. `src/demo/data/hospitalInventory.js`,
  each with its own transaction log) — carried straight into the schema.
- **i18n is a static client-side dictionary** (`src/i18n/I18nContext.jsx`,
  `src/locales/{en,ru,tg}.json`) resolved by key, e.g. `t('nav.dashboard')`.
  Notification/audit messages are currently hardcoded English strings built
  in the reducer (e.g. `` `Your appointment status changed to "${status}"` ``).
  §12 addresses how the backend avoids storing translated strings.

## 2. Stack

| Layer | Choice | Notes |
|---|---|---|
| Frontend | React 18 + React Router 6 (existing, unchanged) | Talks to the backend over REST + JSON |
| Backend | Node.js + Express | One Express app, modular routers per resource |
| Database | MongoDB Atlas | Mongoose as the ODM for schema validation and middleware hooks |
| File storage | Firebase Storage (Admin SDK, server-side only) | Metadata in Mongo, binaries in Storage — see [FILE-STORAGE.md](FILE-STORAGE.md) |
| Auth | JWT access + refresh tokens, `bcrypt` password hashing | See [SECURITY.md](SECURITY.md) |
| Validation | `zod` (or `joi`) at the route boundary | Reject bad input before it reaches a controller |

No ORM/GraphQL layer, no microservices, no message queue. This is a
single-hospital HMS; a modular monolith (one Express app, cleanly separated
route/controller/service modules per domain) is the right size. Nothing here
should be re-litigated until real scale problems appear.

## 3. Module boundaries

Each domain gets its own route file, controller, service, and Mongoose model,
grouped by folder — mirroring the frontend's own role/domain split so the
mapping from "page" to "backend module" stays obvious:

```
backend/
  src/
    config/            env loading, db connection, firebase init
    middleware/         auth, permission check, error handler, rate limit, audit
    modules/
      auth/
      users/             users + roles + permission overrides
      patients/
      appointments/
      visits/
      consultations/
      lab/               labOrders + labReports
      radiology/         radiologyOrders + radiologyReports
      pharmacy/          prescriptions + medicineIssues + pharmacyInventory
      hospitalInventory/
      ipd/               admissions + vitals + nursingNotes + wards/beds
      billing/           bills + payments
      tasks/
      notifications/
      files/
      audit/
    utils/
    app.js
    server.js
```

Every module follows the same shape: `routes.js` (declares method+path+
middleware), `controller.js` (parses request, calls service, shapes
response), `service.js` (business logic, the only place that touches the
model), `model.js` (Mongoose schema). Controllers never touch Mongoose
directly — this is what keeps permission checks and audit logging
consistent, since both live in middleware/service, not scattered across
route handlers.

## 4. Cross-cutting concerns (where they live)

- **AuthN** — `middleware/auth.js`: verifies the JWT, attaches
  `req.user = { id, role, permissions, patientId? }` to the request.
- **AuthZ** — `middleware/requirePermission('resource.action')`: computed
  once at login (role defaults ± per-user overrides) and re-derived on token
  refresh so a permission change takes effect without every open tab needing
  to be manually logged out. See [AUTHORIZATION-MATRIX.md](AUTHORIZATION-MATRIX.md).
- **Patient-level scoping** — a second middleware,
  `middleware/scopeToPatient.js`, used on patient-role routes only: forces
  every query to filter by `req.user.patientId`, so a patient can never
  reach another patient's record even with a guessed ID in the URL.
- **Audit logging** — `middleware/audit.js` wraps controller actions flagged
  as sensitive (see the action list in
  [AUTHORIZATION-MATRIX.md §Audited actions](AUTHORIZATION-MATRIX.md)) and
  writes one `auditLogs` document per action, capturing before/after state
  where the action is an update. This generalizes the `pushAudit()` calls
  already in every reducer branch — same intent, moved server-side and made
  tamper-resistant (§12 of [SECURITY.md](SECURITY.md)).
- **Notifications** — a `notificationService.notify(userId, { code, params,
  link })` call, invoked from inside the relevant service method (e.g.
  `labService.verifyReport()` calls it once verification succeeds), the same
  place `pushNotification()` is called today. See §12 below for why it
  stores a `code`, not a rendered string.
- **Validation** — schema-level, in each module's `validation.js`, run as
  route middleware before the controller executes.

## 5. Roles

Backend supports exactly the 10 roles already defined in the frontend
(`admin`, `receptionist`, `doctor`, `lab`, `pharmacist`, `radiology`,
`nursing`, `billing`, `worker`, `patient`). Roles are **not** hardcoded into
authorization logic beyond seeding their default permission sets — see
[AUTHORIZATION-MATRIX.md](AUTHORIZATION-MATRIX.md) for why permissions, not
roles, are the actual unit of enforcement.

## 6. Patient self-service vs. staff-facing API

Both are served by the same Express app and the same resource routes (e.g.
`GET /api/appointments`) — not a separate API — with the permission and
patient-scoping middleware doing the narrowing. This matches the frontend,
where `pages/patient/*` and `pages/reception/*` both go through the same
`useActions()` hook against the same shared state. Duplicating endpoints
per-role would only create drift.

## 7. Patient identity model

```
User (login credentials, role)
  └─ patientId (only present when role === "patient")
       └─ Patient (clinical/demographic profile, MRN)
            └─ Visits
                 └─ Consultations, Lab, Radiology, Prescriptions, Bills, Files
```

A `Patient` document can exist **with no `User`** (reception-registered,
walk-in patients who never create an online account — the common case today)
or be **linked to exactly one `User`** (self-registered, or later linked via
"Use Existing Patient"). A `User` with role `patient` always has exactly one
`patientId`. This is a direct match for the existing `patients` +
`accounts` split in `reducer.js`.

**Dedup rule at self-registration** (`POST /api/auth/register-patient`):
search `patients` by normalized phone OR normalized email. If a match is
found, return it as a candidate (`409` with the candidate in the body,
mirroring `duplicateMatch` in `PatientRegister.jsx`) and require the client
to explicitly choose `linkExisting` or `createNew` in a follow-up call — the
backend never silently merges or silently creates a duplicate. This is
authorization-relevant: linking a login to an existing patient profile must
not let just anyone claim any MRN, so linking additionally requires the
phone or email used at registration to match the target patient's phone or
email on file (already implicit in the frontend's dedup search — the
backend makes it a server-side invariant instead of a UI nicety).

## 8. Conflicts, gaps, and assumptions

**Missing blueprint.** `docs/MASTER-BLUEPRINT.md` referenced throughout the
codebase does not exist in the repo or in git history. Everything in
`docs/backend/` is derived from the working implementation plus the task
brief. If a real blueprint exists outside this repository, it should be
added and reconciled against these documents before implementation starts.

**Visit is currently 1:1 with Appointment.** The task brief asks for Visit
and Appointment to be distinct, and for IPD to have its own admission-driven
flow. The frontend's `buildVisits()` only ever derives a visit from an
appointment. The schema in [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md)
introduces `visits` as a first-class collection with an optional
`appointmentId` (present for OPD visits, absent for IPD-admission-only or
walk-in visits) — a superset of what the frontend does today, not a
contradiction of it. When the frontend is wired to the real API (Phase 14),
`buildVisits()`'s job moves server-side into `GET /api/patients/:id/visits`.

**Permission overrides are entirely new.** Nothing in the frontend does
per-user permission overrides today (`RequireRole` is role-only). This is
new backend surface with no existing UI to reverse-engineer from — the
model in [AUTHORIZATION-MATRIX.md](AUTHORIZATION-MATRIX.md) is a fresh
design against the task brief's §4/§5/§6, sized to the roles and resources
that actually exist in this app.

**Bed/ward availability is computed client-side today** (`AdmitPatientModal.jsx`
filters `BEDS` by admissions with `status === 'Admitted'`), which is a race
condition waiting to happen with two concurrent admissions. The backend
schema makes `beds` a stateful collection with an atomic
`findOneAndUpdate({ status: 'Available' }, { status: 'Occupied' })`
admission — see [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md).

**IDs.** The frontend mints human-readable IDs client-side
(`nextMrn()`/`uid()` in `src/utils/ids.js`, a plain in-memory counter). A
backend with concurrent requests cannot use an in-memory counter safely.
[DATABASE-SCHEMA.md](DATABASE-SCHEMA.md) replaces it with a `counters`
collection incremented via `findOneAndUpdate(..., { $inc: { seq: 1 } })`,
which is atomic in MongoDB — same output format (`SH-000123`, `APT-000045`,
…), safe under concurrency.

**Tax is already a real field, not hardcoded** — `CreateInvoiceModal.jsx`
computes `taxAmount` from a `taxRate` input, both stored on the bill. No
gap here; the backend keeps `taxRate`/`taxAmount` as stored fields, not a
computed constant, consistent with the task brief's §18.

**No assumption of a payment gateway.** `payments` in the demo are always
manually recorded (cash/card/etc. method as a free-text-ish enum, no gateway
callback). The backend design doesn't assume a payment gateway integration
unless the user asks for one later — recording payments stays a staff-entered
action, same as today.

## Related documents

- [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md) — collections, fields, relationships
- [API-SPECIFICATION.md](API-SPECIFICATION.md) — REST surface
- [AUTHORIZATION-MATRIX.md](AUTHORIZATION-MATRIX.md) — roles, permissions, overrides
- [SECURITY.md](SECURITY.md) — auth, hardening, billing security
- [FILE-STORAGE.md](FILE-STORAGE.md) — Firebase Storage strategy
- [IMPLEMENTATION-PLAN.md](IMPLEMENTATION-PLAN.md) — phased build order
