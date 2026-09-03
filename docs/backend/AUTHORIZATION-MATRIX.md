# Shafran HMS — Authorization Matrix

Status: design only. This is new ground — the frontend today only checks
`currentUser.role === requiredRole` (`src/components/RequireRole.jsx`); there
is no per-user permission override anywhere in the existing implementation.
Everything below is a fresh design against the task brief's requirements,
sized to the roles and workflows this app actually has.

## 1. Model

```
effectivePermissions(user) =
    defaultPermissions(user.role)
    ∪ user.permissionOverrides.add
    −  user.permissionOverrides.remove
```

- **Role** gives a starting set of permissions (`roles.defaultPermissions`,
  [DATABASE-SCHEMA.md §2](DATABASE-SCHEMA.md#2-roles)).
- **Per-user overrides** (`users.permissionOverrides`,
  [DATABASE-SCHEMA.md §1](DATABASE-SCHEMA.md#1-users)) add or remove
  individual permission keys for exactly one user, without touching the
  role's defaults or any other user of that role. This is the mechanism
  behind the task brief's example: giving one doctor `radiology.view`
  without granting it to every doctor, or removing
  `pharmacy.prescriptions.create` from one doctor without affecting the rest.
- Permissions are resolved **per request**, not baked into the JWT. The
  access token carries only `{ userId, role }`; `middleware/auth.js` loads
  the user's current role + overrides on each request. This is what makes a
  permission change (or a disabled account) take effect on the user's very
  next API call instead of waiting for their token to expire or forcing a
  re-login. At this scale a plain DB read per request is fine — an in-memory
  cache with a short TTL is a valid later optimization, not a Phase 1
  requirement.
- **Frontend hiding is not security.** `RequireRole` today only gates page
  rendering; every one of these permission keys must be independently
  enforced by backend middleware on the corresponding route, so a hidden
  button is not the only thing standing between a role and an action.

## 2. Permission catalog

`resource.action` naming, matching the frontend's existing route/module
boundaries. This is the seed data for the `permissions` collection.

| Resource | Actions |
|---|---|
| `patients` | `view`, `create`, `edit` |
| `appointments` | `view`, `create`, `edit`, `cancel` |
| `visits` | `view` |
| `consultations` | `view`, `create`, `edit` |
| `diagnoses` | `view` |
| `lab` | `view`, `create`, `edit`, `verify` |
| `radiology` | `view`, `create`, `edit`, `upload`, `verify` |
| `pharmacy.prescriptions` | `view`, `create`, `issue` |
| `pharmacy.inventory` | `view`, `add`, `edit` |
| `hospital_inventory` | `view`, `create`, `edit`, `movement` |
| `ipd` | `view`, `admit`, `discharge`, `transfer`, `vitals.record`, `notes.create` |
| `billing` | `view`, `create`, `payment`, `refund` |
| `tasks` | `view`, `create`, `assign`, `edit`, `updateStatus`, `comment` |
| `followups` | `view`, `create`, `edit` |
| `files` | `view`, `upload`, `remove` |
| `notifications` | `view` |
| `users` | `view`, `create`, `edit`, `disable` |
| `permissions` | `view`, `manage` |
| `audit` | `view` |
| `reports` | `view` |
| `settings` | `manage` |

`patients.view`/`edit` and `billing.view` etc. are **resource-level**, not
row-level, permissions — row-level narrowing (a patient only ever sees their
own record; a nurse only sees patients on their ward) is a second,
independent check described in §4.

## 3. Default role → permission matrix

"✓" = granted by default. Every cell is overridable per-user via
`permissionOverrides` unless marked 🔒 (see §5).

| Permission | admin | receptionist | doctor | lab | pharmacist | radiology | nursing | billing | worker | patient |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| patients.view | ✓ | ✓ | ✓ | ✓ (scoped) | ✓ (scoped) | ✓ (scoped) | ✓ (scoped) | ✓ (scoped) | | own only |
| patients.create | ✓ | ✓ | | | | | | | | |
| patients.edit | ✓ | ✓ | | | | | | | | own profile only |
| appointments.view | ✓ | ✓ | ✓ | | | | | | | own only |
| appointments.create | ✓ | ✓ | | | | | | | | own (self-book) |
| appointments.edit | ✓ | ✓ | ✓ (status) | | | | | | | |
| appointments.cancel | ✓ | ✓ | | | | | | | | own |
| visits.view | ✓ | ✓ | ✓ | ✓ (scoped) | ✓ (scoped) | ✓ (scoped) | ✓ (scoped) | ✓ (scoped) | | own only |
| consultations.view | ✓ | | ✓ | | | | | | | own only |
| consultations.create | ✓ | | ✓ | | | | | | | |
| consultations.edit | ✓ | | ✓ | | | | | | | |
| diagnoses.view | ✓ | | ✓ | | | | | | | own only |
| lab.view | ✓ | | ✓ | ✓ | | | | | | own only |
| lab.create | ✓ | | ✓ | | | | | | | |
| lab.edit | ✓ | | | ✓ | | | | | | |
| lab.verify | ✓ | | | ✓ | | | | | | |
| radiology.view | ✓ | | ✓ | | | ✓ | | | | own only |
| radiology.create | ✓ | | ✓ | | | | | | | |
| radiology.edit | ✓ | | | | | ✓ | | | | |
| radiology.upload | ✓ | | | | | ✓ | | | | |
| radiology.verify | ✓ | | | | | ✓ | | | | |
| pharmacy.prescriptions.view | ✓ | | ✓ | | ✓ | | | | | own only |
| pharmacy.prescriptions.create | ✓ | | ✓ | | | | | | | |
| pharmacy.prescriptions.issue | ✓ | | | | ✓ | | | | | |
| pharmacy.inventory.view | ✓ | | | | ✓ | | | | | |
| pharmacy.inventory.add | ✓ | | | | ✓ | | | | | |
| pharmacy.inventory.edit | ✓ | | | | ✓ | | | | | |
| hospital_inventory.view | ✓ | | | | | | ✓ | | | |
| hospital_inventory.create | ✓ | | | | | | | | | |
| hospital_inventory.edit | ✓ | | | | | | | | | |
| hospital_inventory.movement | ✓ | | | | | | ✓ | | | |
| ipd.view | ✓ | | ✓ | | | | ✓ | | | |
| ipd.admit | ✓ | | | | | | ✓ | | | |
| ipd.discharge | ✓ | | | | | | ✓ | | | |
| ipd.transfer | ✓ | | | | | | ✓ | | | |
| ipd.vitals.record | ✓ | | | | | | ✓ | | | |
| ipd.notes.create | ✓ | | | | | | ✓ | | | |
| billing.view | ✓ | | | | | | | ✓ | | own only |
| billing.create | ✓ | | | | | | | ✓ | | |
| billing.payment | ✓ | | | | | | | ✓ | | |
| billing.refund | ✓ 🔒 | | | | | | | | | |
| tasks.view | ✓ | ✓ (own) | ✓ (own) | ✓ (own) | ✓ (own) | ✓ (own) | ✓ (own) | ✓ (own) | ✓ (own) | |
| tasks.create | ✓ | | | | | | | | | |
| tasks.assign | ✓ | | | | | | | | | |
| tasks.updateStatus | ✓ | ✓ (own) | ✓ (own) | ✓ (own) | ✓ (own) | ✓ (own) | ✓ (own) | ✓ (own) | ✓ (own) | |
| tasks.comment | ✓ | ✓ (own) | ✓ (own) | ✓ (own) | ✓ (own) | ✓ (own) | ✓ (own) | ✓ (own) | ✓ (own) | |
| followups.view | ✓ | | ✓ | | | | | | | own only |
| followups.create | ✓ | | ✓ | | | | | | | |
| files.view | ✓ | | ✓ (scoped) | ✓ (scoped) | | ✓ (scoped) | ✓ (scoped) | | | own only |
| files.upload | ✓ | | | ✓ | | ✓ | | | | |
| files.remove | ✓ | | | | | ✓ | | | | |
| notifications.view | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| users.view | ✓ 🔒 | | | | | | | | | |
| users.create | ✓ 🔒 | | | | | | | | | |
| users.edit | ✓ 🔒 | | | | | | | | | |
| users.disable | ✓ 🔒 | | | | | | | | | |
| permissions.view | ✓ 🔒 | | | | | | | | | |
| permissions.manage | ✓ 🔒 | | | | | | | | | |
| audit.view | ✓ 🔒 | | | | | | | | | |
| reports.view | ✓ | | | | | | | | | |
| settings.manage | ✓ 🔒 | | | | | | | | | |

`(scoped)` — granted by default, but always narrowed by the row-level rule
in §4 (e.g. a lab technician's `patients.view` only resolves patients that
have a lab order, never the full roster).

`billing.refund` defaults to admin-only, deliberately — issuing a refund is
the one billing action not handed to the Billing role by default, per the
task brief's emphasis on billing sensitivity. An admin can grant it to a
specific trusted billing user via `permissionOverrides.add`.

## 4. Row-level (resource-instance) authorization

Permission keys answer "can this role/user perform this *kind* of action at
all." A second, independent check narrows *which records*:

- **Patient role**: every patient-scoped route (`/api/patients/:id/...`,
  `/api/appointments?patientId=...`, etc.) is additionally filtered to
  `req.user.patientId` by `middleware/scopeToPatient.js`
  ([ARCHITECTURE.md §4](ARCHITECTURE.md#4-cross-cutting-concerns-where-they-live)).
  A patient can never read or act on another patient's data, full stop —
  this is not overridable, because it isn't a permission, it's an identity
  boundary.
- **Clinical/support roles with "(scoped)" access** (lab, pharmacist,
  radiology, nursing, billing): `patients.view` resolves only to patients
  that have an active order/prescription/admission/bill relevant to that
  role, mirroring what each role's dashboard already surfaces in the
  frontend (`pages/lab/Patients.jsx`, `pages/pharmacy/Patients.jsx`, etc.).
  This keeps a lab technician from browsing the full patient roster while
  still letting them see everything they need for patients on their own
  worklist.

## 5. Protected permissions (privilege-escalation prevention)

`users.*` and `permissions.*` (marked 🔒 above) are **not eligible for
`permissionOverrides`** — they can only ever be true for a user whose `role`
is `admin`. This closes the one loophole the override mechanism would
otherwise open: an admin accidentally (or a compromised admin session
maliciously) granting `permissions.manage` to a non-admin user, who could
then grant themselves anything.

Enforced at the service layer (`modules/users/service.js`), not just at the
route:

1. `PATCH /api/users/:id/permissions` and `PATCH /api/users/:id/role`
   require the caller to already hold `permissions.manage`.
2. A caller can never modify their **own** role or `permissionOverrides` —
   even an admin — to prevent both self-escalation and accidental
   self-lockout. A second admin account must make that change.
3. The service rejects any `permissionOverrides.add` entry that starts with
   `users.` or `permissions.` unless the target user's `role` is `admin`.
4. Changing a user's `role` away from `admin` clears any 🔒 permissions from
   their `permissionOverrides` in the same transaction, so a demoted admin
   doesn't retain them as a leftover override.

## 6. Audited actions

Every one of these calls `middleware/audit.js` (see
[SECURITY.md §Audit logging](SECURITY.md#audit-logging)). List extends the
task brief's examples with the actions this app's modules actually have:

```
CREATE_PATIENT, EDIT_PATIENT, LINK_PATIENT_ACCOUNT
CREATE_APPOINTMENT, EDIT_APPOINTMENT, CANCEL_APPOINTMENT
CREATE_CONSULTATION, EDIT_CONSULTATION
CREATE_LAB_ORDER, EDIT_LAB_ORDER, VERIFY_LAB_REPORT
CREATE_RADIOLOGY_ORDER, UPLOAD_RADIOLOGY_FILE, VERIFY_RADIOLOGY_REPORT
CREATE_PRESCRIPTION, ISSUE_MEDICINE
ADD_PHARMACY_STOCK, EDIT_PHARMACY_STOCK
ADD_HOSPITAL_ITEM, HOSPITAL_INVENTORY_MOVEMENT
ADMIT_PATIENT, DISCHARGE_PATIENT, TRANSFER_PATIENT
CREATE_BILL, RECORD_PAYMENT, ISSUE_REFUND
CREATE_TASK, ASSIGN_TASK, UPDATE_TASK_STATUS
CREATE_USER, EDIT_USER, DISABLE_USER, ENABLE_USER
CHANGE_USER_ROLE, CHANGE_USER_PERMISSION
RESET_USER_CREDENTIALS
REMOVE_FILE
```

## 7. Frontend integration note

Wiring the real backend to the existing frontend (Phase 14 of
[IMPLEMENTATION-PLAN.md](IMPLEMENTATION-PLAN.md)) will need `RequireRole` to
become permission-aware (e.g. `RequirePermission('billing.refund')`) instead
of role-only, and the login response to include `effectivePermissions` so
the frontend can conditionally render controls it currently always shows to
an entire role. That is a frontend change for a later phase — nothing in
this document changes the frontend today.
