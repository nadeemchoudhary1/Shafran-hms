# Shafran HMS — Security Architecture

Status: **describes the actual implementation** as of Step 15 (Security
Testing + Production Hardening), not the original pre-implementation
design. Where the real system diverges from what was originally planned
here, this document has been corrected to match reality — see each
module's own `backend/README.md` "Deviations" section for the reasoning
behind each divergence. A control is only listed here if it is actually
implemented and exercised by the test suite; known gaps are listed
explicitly in "Known limitations" rather than silently omitted.

## Authentication

- **Password hashing**: `bcryptjs` (pure-JS bcrypt, cost 12) —
  `utils/password.js`. Never store or log a raw password.
- **Tokens**: short-lived JWT access token (default 15 min,
  `JWT_ACCESS_EXPIRES_IN`) + a long-lived, server-stored, single-use
  **rotating** refresh token (default 7 days) — the standard split. Every
  `POST /api/auth/refresh` call revokes the presented refresh token and
  issues a new one (`RefreshToken` collection, hashed at rest via
  `utils/tokens.js#hashRefreshToken`), so a stolen refresh token that's
  ever actually used is immediately invalidated for its original holder
  too (detectable token replay).
  - Access token payload: `{ sub: userId, role }` only — no permissions,
    no PII. `middleware/auth.js#requireAuth` re-loads the user's current
    role, `isActive` status, and permission overrides from the database
    **on every request**, not from the token — a permission change,
    role change, or account disable takes effect on the user's very next
    call, not at token expiry. Verified by
    `test/security-hardening.test.js` ("a disabled user's still-unexpired
    access token is rejected on the very next request").
  - Transport: refresh token in an `httpOnly`, `SameSite=Strict` cookie
    (`Secure` in production — `env.isProduction` gate in
    `auth.controller.js`), scoped to `Path=/api/auth` (not the narrower
    `/api/auth/refresh` originally planned — a cookie's `Path` is
    matched by prefix, so the narrower path was never sent to
    `/api/auth/logout`, silently breaking logout; see `backend/README.md`
    "Deviations"). Access token is returned in the response body and
    held **in memory only** on the frontend (`src/api/client.js`) — never
    `localStorage`/`sessionStorage` — to limit exposure to XSS and to
    survive nothing across a hard page reload except via the httpOnly
    cookie.
- **Login**: `POST /api/auth/login` accepts email **or** phone. A wrong
  identifier and a wrong password both return the same generic "Invalid
  email/phone or password" — never reveals whether the account exists.
- **Account lockout**: 5 consecutive failed attempts locks the account
  for 15 minutes (`ACCOUNT_LOCKOUT_MAX_ATTEMPTS`/`_DURATION`),
  independent of the IP-based rate limiter below.
- **Patient self-registration / account linking**: the duplicate-match
  check (`patientService.js`) always runs server-side against
  phone/email already on file; a client can only proceed past a detected
  duplicate by explicitly confirming (`force`/`createNewAnyway`), never
  silently.
- **Not implemented**: a separate "billing step-up re-authentication"
  (PIN-based short-lived elevated session for `billing.payment`/
  `billing.refund`) was planned early in the project but was never built
  — see "Known limitations" below. The frontend's `BillingLockOverlay`/
  `useInactivityLock` remain a **client-side UX affordance only**;
  `billing.payment`/`billing.refund` are enforced by the normal
  permission system (below), not by session freshness.

## Authorization / RBAC

Full catalog in [AUTHORIZATION-MATRIX.md](AUTHORIZATION-MATRIX.md).
Summary of what's actually enforced:

- **Role default permissions + per-user overrides**, resolved fresh on
  every request (`utils/permissions.js#computeEffectivePermissions` =
  role defaults ∪ `overrides.add` − `overrides.remove`). Every protected
  route declares its required permission(s) via
  `middleware/requirePermission.js` — default-deny (a route with no
  `requirePermission` call is a bug, not an intentionally open route).
- **Protected permission prefixes**: any `users.*`/`permissions.*`
  permission key can never be granted to a non-admin role via an
  override, even by an admin — closes the "grant myself `users.edit`
  then edit my own role" escalation path entirely, not just for the one
  or two most obviously dangerous keys. Verified explicitly by
  `test/security-hardening.test.js`.
- **Self-protection safeguards** (`services/userService.js`): a user can
  never change their own role, grant/remove their own permissions, or
  disable their own account through the normal admin API — regardless of
  what permissions they hold. A disable or role-change that would leave
  **zero active admin accounts** is refused outright
  (`assertNotLastActiveAdmin`), from any actor.
- **Row-level ("resource-level") authorization**: every module that
  returns a specific record (patients, appointments, visits,
  consultations, lab orders, radiology requests, prescriptions,
  admissions, bills, tasks, notifications, hospital-inventory items)
  checks *ownership*, not just the resource-level permission — a
  `patient`-role caller only ever resolves their own record (**404, not
  403**, so the response can't be used to enumerate whether another
  MRN/id exists); a `doctor`-role caller is scoped to records they
  created/are assigned to where the module defines that relationship.
  Every module's own test file exercises this with the exact "change the
  ID in the request" attack the OWASP IDOR/BOLA guidance describes (e.g.
  `lab.test.js` #46, `billing.test.js` #37-40, `ipd.test.js`,
  `tasks.test.js`).
- **Minimum-necessary field projection**: patient records are projected
  through a role-keyed field allow-list (`patientService.js`'s
  `FIELDS_BY_ROLE`) — e.g. a pharmacist/billing/lab caller never receives
  fields like `emergencyContact`/`registrationChannel` that only
  reception/admin/the treating doctor need.

## Input & API validation

- Every route validates `body`/`query`/`params` against a `zod` schema
  in `middleware/validate.js`, run **before** the controller — unknown
  fields are stripped (Zod's default `.object()` behavior, not
  `.passthrough()`), which is the primary mass-assignment defense (§7):
  a client cannot submit `createdBy`, `role`, `permissionOverrides`,
  `isActive`, computed financial/stock totals, etc. on a create/update
  call and have them silently applied — verified directly by
  `test/security-hardening.test.js` ("extra privileged fields in a
  create-user payload are silently ignored").
  Server-authoritative values (MRNs, bill numbers, receipt numbers, task
  numbers, computed totals/balances, stock quantities, `createdBy`/
  `updatedBy`/`performedBy`) are always derived server-side from the
  authenticated actor and never accepted from the request, even when a
  field with that name is present in the body.
- ObjectId route/query params are validated against a strict hex regex
  before ever reaching a Mongoose query — a malformed id returns a clean
  `400`, not a `500` from a `CastError` (Mongoose `CastError`s are also
  caught centrally in `errorHandler.js` as a defense-in-depth backstop).
- Every list endpoint enforces server-side pagination with a capped
  `limit` (typically 100-200 max) — no endpoint returns an unbounded
  result set regardless of what a client requests.

## MongoDB injection protection

- Mongoose's query builders parameterize automatically; the app never
  interpolates raw request input into an operator position.
- `express-mongo-sanitize` strips any request key starting with `$` or
  containing `.` from `req.body`/`query`/`params` before a controller
  ever sees it — closes the classic `{"email":{"$gt":""}}`-style
  injection class.
- `mongoose.set('sanitizeFilter', true)` was tried and deliberately
  **removed** — it also mangled legitimate server-constructed query
  operators (date-range `$gte`/`$lte`, `$in` batch lookups), which is a
  worse outcome than the redundant defense it added on top of
  `express-mongo-sanitize` + per-field `zod` validation. See
  `backend/README.md` "Deviations" (Step 4) for the specific bug this
  caused before it was removed.
- No `$where`, no raw JS execution against the database, anywhere.

## Rate limiting & brute-force protection

Four distinct `express-rate-limit` instances (`middleware/rateLimiter.js`,
`middleware/authRateLimiter.js`), each sized to the endpoint it protects
rather than one blanket number:

| Limiter | Scope | Default |
|---|---|---|
| `globalRateLimiter` | every `/api/*` request | 300 / 15 min per IP |
| `loginRateLimiter` | `POST /api/auth/login` | 10 / 15 min per IP+identifier |
| `registrationRateLimiter` | patient self-registration/account-link | 10 / 15 min per IP+identifier |
| `sensitiveAdminActionLimiter` | user status/role/permission changes, credential reset | 60 / 15 min per admin user id |
| `uploadRateLimiter` | radiology file upload | 60 / 15 min per user id |

Plus the independent **account-level lockout** described under
Authentication (5 failed attempts → 15-minute cooldown), which survives
even a distributed attack spread across many IPs against one account.

## CORS & security headers

- CORS: explicit allow-list from `CLIENT_URL` (comma-separated,
  environment-controlled) — **never** `Access-Control-Allow-Origin: *`.
  `credentials: true` (required for the refresh-token cookie). A request
  from an unlisted origin is rejected at the CORS layer.
- `helmet()` applied with its default policy set: `Content-Security-Policy`
  (`default-src 'self'`, appropriate for a pure JSON API with no HTML/JS
  served from this origin), `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: SAMEORIGIN`, `Strict-Transport-Security`,
  `Referrer-Policy: no-referrer`, `X-DNS-Prefetch-Control: off`. Not
  customized beyond Helmet's defaults — nothing in this API needs a
  looser CSP (no inline scripts, no third-party embeds).

## Cookies / CSRF

- Only the refresh token is cookie-based (`httpOnly`, `SameSite=Strict`,
  `Path=/api/auth`). Every other authenticated request uses an
  `Authorization: Bearer` header, which a cross-site page cannot forge
  (unlike a cookie, it isn't attached automatically by the browser) —
  this is what actually closes CSRF for state-changing requests, not a
  CSRF token. `SameSite=Strict` on the refresh cookie additionally
  prevents it from being sent at all on a cross-site request (including
  the refresh endpoint itself), so even a CSRF attempt against
  `/api/auth/refresh` specifically fails.

## File upload validation & access (Radiology / Firebase Storage)

Full detail in [FILE-STORAGE.md](FILE-STORAGE.md). What's actually
enforced (`middleware/uploadRadiologyFile.js`, `utils/fileValidation.js`,
`services/storageService.js`):

- Allow-listed MIME type **and** extension **and** magic-byte/file-signature
  check (PDF, JPEG, PNG) — a renamed/relabeled file with mismatched
  content is rejected even if its declared MIME type looks valid.
- Server-side size cap (`MAX_RADIOLOGY_FILE_SIZE_MB`, default 10MB) —
  the frontend's own check is a UX nicety only.
- Filenames are never trusted as a storage path — `generateFileId()`
  (`crypto.randomUUID()`-based) generates the actual storage key; the
  original filename is stored as metadata only.
- The Firebase Storage bucket is private; no file is ever served from a
  public bucket URL. Every download goes through a backend endpoint that
  re-checks the requester's authorization for that specific file's
  patient/request before minting a short-lived signed URL — verified by
  `radiology.test.js` ("unauthorized user cannot access file", "patient
  cannot access another patient's report").
- Firebase Admin SDK credentials (service-account `client_email`/
  `private_key`) come only from environment variables
  (`FIREBASE_CLIENT_EMAIL`/`FIREBASE_PRIVATE_KEY`), lazily initialized —
  the app boots and every non-Storage route works fine with these unset;
  only a route that actually touches Storage fails, clearly. The
  Firebase **Web SDK** config (safe to be public — project id, API key,
  storage bucket) is never treated as a substitute for these, and never
  used server-side.

## Error handling

- A single centralized error-handling middleware (`errorHandler.js`)
  catches every thrown/rejected error. The full detail (message + stack)
  is always logged server-side; the response body only ever includes
  `stack` when `NODE_ENV !== 'production'` — verified directly against a
  live production-mode server instance during the Step 15 audit (a
  malformed-JSON request returns `{"success":false,"message":"Malformed
  JSON body"}` with no `stack` field at all in production mode).
- Every response follows one shape: `{ success: true, data }` on success,
  `{ success: false, message, errors? }` on failure (the Step 1 task
  brief's chosen shape — not the `{error:{code,message,fields?}}` shape
  originally sketched before implementation began; both carry equivalent
  information).
- Mongoose `ValidationError`/`CastError` and MongoDB duplicate-key errors
  (`code: 11000`) are mapped to clean `400`/`409` responses rather than
  leaking a raw driver error message.

## Logging

- Structured JSON logs (`pino` + `pino-http`), to stdout.
- **Redaction** (`utils/logger.js`): `req.headers.authorization`,
  `req.headers.cookie`, and `res.headers["set-cookie"]` are redacted at
  the logger level — this closes a real gap found during the Step 15
  audit, where every request's live bearer token and refresh-token
  cookie value were being written to logs in full via `pino-http`'s
  default request/response serializers. Also redacts any field literally
  named `password`/`passwordHash`/`tempPassword`/`pin`/`token`/
  `accessToken`/`refreshToken` one level deep, as defense in depth for
  any call site that logs an object containing one of those keys
  directly. Verified by `test/security-hardening.test.js` against the
  actual exported redact configuration (not a hand-copied duplicate).
- Every module's own `auditLog(action, meta)` calls (and the centralized
  `services/auditService.js` they route through — see "Audit logging"
  below) never include clinical note text, financial line-item detail,
  or payment method/reference numbers in `meta` — only ids and action
  names.

## Audit logging

- Centralized `AuditLog` model + `services/auditService.js`
  (Step 13) — **every** existing module's local audit-log call already
  routes through this single write path (`utils/auditLog.js`), so
  ~90 distinct action types across every module (auth, patients,
  appointments, consultations, lab, radiology, pharmacy, IPD, billing,
  hospital inventory, tasks, user/permission management) are persisted,
  not just logged to stdout.
- **Redaction on write**: `metadata`/`previousState`/`newState` are
  deep-walked and any key matching a secret-shaped name is replaced with
  `[redacted]` before the record is ever written — independent of the
  application-log redaction above, so a secret can't reach the audit
  collection even via a different path.
- **Immutable**: no route exists to update or delete an `AuditLog`
  document, for any role including admin. There is no
  `audit.update`/`audit.delete` permission in the catalog at all.
- **Admin-only read access** (`audit.view`, admin-only by default) —
  verified by `audit.test.js`.
- Admin actions themselves are audited (`CREATE_USER`, `CHANGE_USER_ROLE`,
  `CHANGE_USER_PERMISSION`, `RESET_USER_CREDENTIALS`, `DISABLE_USER`/
  `ENABLE_USER`), including who viewed the audit log itself
  (`VIEW_AUDIT_LOGS`).

## Secret management & environment variables

- All secrets (`MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`,
  `FIREBASE_CLIENT_EMAIL`/`FIREBASE_PRIVATE_KEY`, `ADMIN_PASSWORD`) come
  from environment variables loaded once at boot (`config/env.js`);
  `MONGODB_URI`/`JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET` are validated
  present at startup — the app refuses to boot rather than run with a
  missing required secret.
- `backend/.env` and the frontend's root `.env` are both git-ignored;
  `backend/.env.example` and the frontend's `.env.example` document every
  variable name with a placeholder only. Verified during the Step 15
  audit: no real secret exists anywhere in tracked files or git history
  (`git log --all -p -- '*.env'` and a full-repository pattern scan for
  Firebase/Mongo/private-key-shaped strings, excluding `node_modules`).
- JWT access and refresh secrets are distinct values.
- Frontend environment variables (`VITE_API_BASE_URL`) are **not**
  secrets by design — Vite bundles every `VITE_`-prefixed variable into
  the browser build. No backend secret has ever been placed in a
  `VITE_`-prefixed variable.

## HTTPS

The app assumes TLS termination happens in front of it (reverse proxy /
hosting platform), not in Node itself. `app.set('trust proxy', 1)` so
`req.secure` and rate-limiting IP detection work correctly behind that
proxy. The refresh cookie's `Secure` flag is gated on
`NODE_ENV=production`, so local HTTP development still works.

## Billing / financial security

- **Server-authoritative money math** (`utils/money.js`): `subtotal`,
  `discountAmount`, `taxAmount`, and `total` are always recomputed
  server-side from `quantity`/`unitPrice`/`taxRate`/`discountType`/
  `discountValue` — a client-submitted `subtotal`/`total`/`balance` is
  silently discarded and overwritten, verified directly by
  `billing.test.js` ("client cannot manipulate subtotal/taxAmount/total").
  All monetary values are integers in minor currency units (paise), never
  floats.
- **Atomic, race-safe payment recording**: a single aggregation-pipeline
  `findOneAndUpdate` (guarded by `$expr` so it only matches when the new
  paid amount would not exceed the total) makes "payment greater than
  balance" and "two concurrent payments over-collect" both structurally
  impossible — verified with a real `Promise.all` concurrent-request test.
- **Refunds are additive, never destructive**: a refund appends a
  `{amountMinor, reason, authorizedBy, refundedAt}` row to the original
  payment's `refunds[]` array; the original payment document is never
  altered or deleted. `billing.refund` is admin-only by default.
- **Immutable once paid/cancelled**: a `Paid` or `Cancelled` bill rejects
  all further edits; a bill can only be cancelled while it has zero
  payments recorded (a partially/fully paid bill must go through the
  refund flow first, never a silent cancellation).
- No card/CVV data is ever accepted, stored, or logged anywhere in the
  system — payment method is a controlled enum (Cash/Card/Bank
  Transfer/UPI/Insurance/Other) with an optional free-text reference
  number, never a card number.

## Pharmacy security

- **Atomic, race-safe stock**: every stock-changing write (dispense,
  stock-in, adjustment) is a `findOneAndUpdate` guarded by
  `{ remainingQuantity: { $gte: n } }`, so `remainingQuantity` can never
  go negative even under concurrent requests — verified with a real
  concurrent-request test in `pharmacy.test.js`.
- **FEFO is server-driven, not client-selectable**: `POST
  /api/pharmacy/issues` accepts only `{ medicineId, quantity }` per
  line — the client can never name a specific batch; the server always
  selects the batch with the nearest expiry that has sufficient stock.
- **Finalized prescriptions are locked**: once `Finalized`, a
  prescription's items cannot be edited — only dispensed against, via
  the dedicated issue endpoint.
- Expired batches are excluded from FEFO selection entirely, regardless
  of remaining quantity.

## IPD / bed security

- **No double-booking**: a bed is claimed via the same atomic
  `findOneAndUpdate({_id, status:'Available'}, {status:'Occupied'})`
  pattern as pharmacy stock — a concurrent double-assignment attempt
  always loses the race and gets `409`, never a double-booked bed.
- **Transfer is claim-then-release**: the new bed is atomically claimed
  *before* the old one is released, with a compensating rollback if
  anything fails in between — a failed transfer never leaves a patient
  bed-less or a bed double-claimed.
- **Full assignment history**: `BedAssignment` is an append-only
  collection (rows are released, never deleted/edited) — the source of
  truth for "who was in bed X and when," independent of the
  denormalized "current bed" fields on `Admission`/`Bed` used for fast
  reads.
- Discharge always releases the current bed assignment as part of the
  same atomic operation that sets the admission to `Discharged`.

## Clinical record integrity

- Consultations, lab reports, and radiology reports all use the same
  **amendment pattern**: once `Finalized`/`Verified`, a record can only
  be changed via a dedicated amendment/correction action that snapshots
  the previous value into an `amendments[]`/`corrections[]` array before
  overwriting — the original finalized data is never silently lost, and
  every amendment records who/when/why.
- A `Verified` lab/radiology result cannot be edited by any role,
  including the technician who entered it — only a fresh correction with
  a reason is possible.

## Sensitive data protection

- PII/PHI is never included in application logs — every `auditLog(...)`
  call across every module logs only ids and action names, never
  clinical note text, diagnosis content, or financial line-item detail.
- `User.toJSON()` unconditionally strips `passwordHash`, `pin`,
  `failedLoginAttempts`, and `lockUntil` from every response — a
  password hash has never been observed in an API response in any test
  across the full suite.
- Patient record responses are shaped per-role (see "Authorization"
  above), not a raw Mongoose document dump.
- MongoDB Atlas: encryption at rest and in transit are Atlas platform
  defaults; no additional field-level encryption is introduced (not
  warranted for the current scope/compliance requirements).

## Known limitations

Documented honestly rather than silently omitted, per this document's
own accuracy requirement:

- **No billing step-up re-authentication.** `billing.payment`/
  `billing.refund` rely on the normal permission system only, not a
  short-lived elevated session. The frontend's inactivity-lock overlay
  is a UX affordance, not a security boundary. Flagged as a known gap
  since Step 10; building it is a genuine architectural addition (new
  middleware, a `POST /api/auth/reauth` endpoint, PIN infrastructure)
  intentionally left out of both Step 10 and this hardening pass rather
  than added as new scope in a step that explicitly forbids new
  features.
- **Row-level scoping for lab/pharmacist/radiology/nursing/billing
  roles is field-level only, not worklist-scoped.** `patients.view` for
  these roles returns every patient (with a reduced field set — see
  "Authorization" above), not only patients the caller has an active
  clinical/financial relationship with. `AUTHORIZATION-MATRIX.md` §4
  originally called for the narrower "only patients with a lab order
  assigned to this technician" scoping; implementing it is a genuine
  query-shape change per module, deliberately deferred rather than
  attempted as a late, insufficiently-tested change in this final step.
- **Dependency vulnerabilities accepted, not silently ignored** — see
  the Step 15 audit report (`docs/SECURITY-AUDIT-REPORT.md`) for the
  specific advisories, why each was left unresolved, and why that's a
  reasonable call given the actual code paths involved.
