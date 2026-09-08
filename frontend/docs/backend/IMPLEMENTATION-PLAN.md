# Shafran HMS — Backend Implementation Plan

Status: design only — nothing described here has been built. This is the
build order for the next phase of work, one module at a time, each phase
independently shippable and testable before the next starts.

The task brief's suggested 15-phase order is sound and is kept almost
as-is; the one structural change is folding **reference/static data**
(departments, wards/beds, the permission catalog, role defaults) into
Phase 1 instead of leaving it implicit, because Patients, Appointments,
IPD, and Authorization all depend on at least one of those existing first.
Diagnoses and follow-ups (own collections in
[DATABASE-SCHEMA.md](DATABASE-SCHEMA.md)) are folded into the phases that
naturally produce them (Consultation, Doctor) rather than getting their own
phase — they have no independent workflow of their own.

## Phase 1 — Backend foundation

- Express app skeleton, `config/env.js` with startup validation
  ([SECURITY.md §Secret management](SECURITY.md#secret-management--environment-variables)).
- MongoDB Atlas connection (Mongoose), connection-error handling.
- Global middleware: `helmet`, CORS allow-list, `express-mongo-sanitize`,
  rate limiter, structured logger, global error handler
  (`{ error: { code, message } }` shape).
- `counters` collection + `nextSequence(name)` helper
  ([DATABASE-SCHEMA.md §17](DATABASE-SCHEMA.md#17-operational-tasks-notifications-files-followups-auditlogs-counters)).
- Seed scripts for static reference data: `departments`, `wards`, `beds`,
  `permissions` catalog, `roles` with `defaultPermissions`
  ([AUTHORIZATION-MATRIX.md §2–3](AUTHORIZATION-MATRIX.md#2-permission-catalog)).
- Exit criteria: app boots against a real Atlas cluster, `/healthz`
  responds, reference collections are seeded and queryable.

## Phase 2 — Authentication + Users + Roles + Permissions

- `users` model, `bcrypt` hashing, `POST /api/auth/login`,
  `POST /api/auth/refresh`, `POST /api/auth/logout`.
- `middleware/auth.js` (token verification) and
  `middleware/requirePermission.js` (effective-permission resolution,
  [AUTHORIZATION-MATRIX.md §1](AUTHORIZATION-MATRIX.md#1-model)).
- Full `/api/users` and `/api/permissions` surface, including the
  privilege-escalation guards in
  [AUTHORIZATION-MATRIX.md §5](AUTHORIZATION-MATRIX.md#5-protected-permissions-privilege-escalation-prevention).
- `middleware/audit.js` wired to `CREATE_USER`, `EDIT_USER`,
  `DISABLE_USER`, `CHANGE_USER_ROLE`, `CHANGE_USER_PERMISSION`.
- Exit criteria: an admin account can create every other role, disable/
  enable accounts, grant/revoke an individual permission override, and
  every one of those actions produces an audit entry. A non-admin cannot
  reach any `/api/users` or `/api/permissions` route.

## Phase 3 — Patients + Patient Accounts

- `doctors` model (seeded from Phase 1's departments).
- `patients` CRUD, MRN generation via `counters`.
- `POST /api/auth/register-patient` + `/link` with the dedup flow
  ([ARCHITECTURE.md §7](ARCHITECTURE.md#7-patient-identity-model)).
- Row-level scoping (`middleware/scopeToPatient.js`) proven against this
  module first, since it's the one every later module reuses.
- Exit criteria: reception can search-then-register (no accidental
  duplicate MRNs), a patient can self-register or link to an existing MRN,
  and a patient token can only ever read their own record.

## Phase 4 — Appointments + Visits/Encounters

- `appointments` CRUD, status transitions.
- `visits` collection: opened on check-in (`status: "Arrived"`) or on IPD
  admission (Phase 9 wires the second path in); `GET /api/patients/:id/visits`
  and `GET /api/patients/:id/summary` replacing `buildVisits()`/
  `visitSummary()`.
- Exit criteria: booking an appointment and checking a patient in produces
  a queryable `visits` record that later phases can hang consultations,
  orders, and bills off of.

## Phase 5 — Doctor + Consultation

- `consultations` CRUD + paired `diagnoses` write
  ([DATABASE-SCHEMA.md §10](DATABASE-SCHEMA.md#10-diagnoses)).
- `followUps` collection, created from a consultation's `followUpDate`.
- Exit criteria: completing a consultation closes that stage of the visit
  timeline and produces a follow-up entry a doctor/patient can later query
  by status, not by re-scanning consultations.

## Phase 6 — Laboratory

- `labOrders`/`labReports`, full status lifecycle, `lab.verify` gate.
- Notifications to doctor + patient on verification
  (`notificationService.notify`, [ARCHITECTURE.md §4](ARCHITECTURE.md#4-cross-cutting-concerns-where-they-live)).
- Exit criteria: a doctor-ordered test flows through to a verified report
  visible to the doctor and the patient, with two notification events and
  two audit entries (`CREATE_LAB_ORDER`, `VERIFY_LAB_REPORT`).

## Phase 7 — Radiology + Firebase Storage

- Firebase Admin SDK integration (this is the first phase that needs it).
- `radiologyOrders`/`radiologyReports`, `files` collection, signed-URL
  issuance ([FILE-STORAGE.md](FILE-STORAGE.md) in full).
- Exit criteria: an uploaded scan is retrievable only via a permission-
  checked signed URL, never a public bucket URL; deleting a file removes
  both the Storage object and its metadata in one request.

## Phase 8 — Pharmacy + Pharmacy Inventory

- `medications`, `pharmacyInventory`, `pharmacyInventoryTransactions`,
  `prescriptions`, `medicineIssues`.
- Stock decrement on issue is a single atomic update per line item
  (`findOneAndUpdate` with a `stock >= quantity` filter, returning `409`
  on insufficient stock instead of letting stock go negative).
- Exit criteria: issuing a prescription against a specific batch produces
  one auditable inventory transaction per medicine line, matches the
  fan-out `ISSUE_MEDICINE` already does in the current reducer, and cannot
  over-issue past available stock even under concurrent requests.

## Phase 9 — IPD/OPD + Nursing

- `wards`/`beds` status transitions, `admissions`, `vitals`, `nursingNotes`.
- Admission opens a `visits` document with `type: "IPD"` (completing the
  loop started in Phase 4) and atomically claims a bed
  ([DATABASE-SCHEMA.md §15](DATABASE-SCHEMA.md#15-ipdopd-wards-beds-admissions-vitals-nursingnotes)).
- Exit criteria: two concurrent admission requests for the same bed produce
  exactly one success and one `409`, never a double-booking.

## Phase 10 — Billing

- `bills`/`payments`, server-computed subtotal/tax/total
  (never trusted from the client).
- Billing step-up re-auth (`/api/auth/reauth`, `requireFreshAuth`
  middleware) gating `billing.payment`/`billing.refund`
  ([SECURITY.md §Billing security](SECURITY.md#billing-security)).
- Exit criteria: a payment recorded on a stale (>5 min) token is rejected
  with `401 REAUTH_REQUIRED`; a successful re-auth via PIN unblocks it;
  every payment and refund produces an audit entry.

## Phase 11 — Hospital Inventory

- `hospitalInventory`/`hospitalInventoryTransactions`, movement types
  (assign/return/damage/maintenance/move/retire), the
  `available + inUse + damaged + underMaintenance <= quantity` invariant
  enforced in the service layer.
- Exit criteria: every movement type updates the right counters and
  produces one transaction record; the invariant can't be violated by any
  sequence of calls.

## Phase 12 — Tasks + Notifications

- `tasks` CRUD, assignment, comments.
- `notifications` — stored as `{ code, params }`, not rendered strings
  ([ARCHITECTURE.md §4](ARCHITECTURE.md#4-cross-cutting-concerns-where-they-live)
  and the i18n note in
  [ARCHITECTURE.md §8](ARCHITECTURE.md#8-conflicts-gaps-and-assumptions)).
  This is also the phase where the corresponding `notify.*` keys get added
  to `src/locales/{en,ru,tg}.json` so the frontend can render them once
  wired up — a small, additive frontend change, not a redesign.
- Exit criteria: every notification-producing event across Phases 3–11 now
  goes through one shared service instead of being ad hoc; a notification
  renders correctly in all three locales.

## Phase 13 — Audit Logs + Admin controls

- `GET /api/admin/audit`, `GET /api/admin/patients/:id/activity`,
  `GET /api/admin/reports/overview`.
- Confirms every action in
  [AUTHORIZATION-MATRIX.md §6](AUTHORIZATION-MATRIX.md#6-audited-actions)
  is actually wired (this phase is as much a verification pass over
  Phases 2–12 as it is new code).
- Exit criteria: every audited action type has at least one real entry
  when exercised end-to-end; no route exists that can delete or edit an
  audit entry.

## Phase 14 — Frontend API integration

- Per the README's own migration note: replace `reducer.js`'s in-memory
  transitions with `fetch`/`axios` calls inside `actions.js`, replace
  `seed.js` with an initial data fetch, replace `AuthContext`'s dummy check
  with real `/api/auth` calls. No page component changes, since every page
  already goes through `useActions()` and never touches the mock arrays
  directly.
- `RequireRole` becomes permission-aware
  ([AUTHORIZATION-MATRIX.md §7](AUTHORIZATION-MATRIX.md#7-frontend-integration-note)).
- `src/services/fileStorage.js`'s `uploadFile`/`getFileUrl` are
  reimplemented against `/api/files`, same function signatures.
- Exit criteria: the existing demo walkthrough (README's "Suggested
  walkthrough") passes end-to-end against the real API with no page
  rewritten, only the data layer underneath it.

## Phase 15 — Security testing + production hardening

- Run the checks in [SECURITY.md](SECURITY.md) against the real deployment:
  rate limits actually trip, CORS actually rejects an unlisted origin,
  headers are present, file upload validation rejects a mismatched
  MIME/extension, mongo-sanitize blocks an operator-injection payload.
- Load-test the two known concurrency-sensitive paths specifically: bed
  admission (Phase 9) and medicine issuance (Phase 8).
- Confirm no secret, password, PIN, or token ever appears in application
  logs; confirm `NODE_ENV=production` suppresses stack traces in error
  responses.
- Exit criteria: sign-off against every item in
  [SECURITY.md](SECURITY.md), not just this phase's checklist — this phase
  verifies, it doesn't introduce the controls (those were built module-by-
  module in the phases above).

## Dependency notes

- Phases 3 (Patients) and 4 (Visits) are hard prerequisites for every
  clinical phase (5–10) — nothing else can reference a `patientId`/`visitId`
  that doesn't yet exist.
- Phase 2 (Auth/Permissions) is a hard prerequisite for everything, since
  every route from Phase 3 onward is permission-gated from the moment it's
  written, not retrofitted later.
- Phase 7 (Firebase Storage) only blocks Radiology's file features
  specifically — Lab (Phase 6) can ship without it and pick up optional lab
  document attachments once Phase 7 lands.
- Phase 14 (frontend integration) can start incrementally per module as
  soon as that module's phase ships — it does not have to wait for Phase 13.
  It's ordered last here because *finishing* it (swapping every remaining
  mock call) depends on every module existing.
