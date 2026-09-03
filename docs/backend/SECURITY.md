# Shafran HMS — Security Architecture

Status: design only. Practical, production-grade choices sized to a
single-hospital HMS — not an enterprise threat-model exercise.

## Authentication

- **Password hashing**: `bcrypt`, cost factor 12. Never store or log a raw
  password. `users.pin` (billing step-up, §Billing security) is hashed the
  same way, kept in a separate field so a leaked password hash doesn't also
  leak the PIN.
- **Tokens**: short-lived JWT access token (15 min) + longer-lived opaque
  refresh token (7 days), the standard split — an access token that leaks
  (e.g. via a compromised client) is only useful for 15 minutes.
  - Access token payload: `{ sub: userId, role }` only. No permissions, no
    PII — permissions are resolved fresh per request (§1 of
    [AUTHORIZATION-MATRIX.md](AUTHORIZATION-MATRIX.md)), so a permission
    change or account disable takes effect immediately rather than waiting
    for token expiry.
  - Refresh tokens are stored server-side (hashed, in a `refreshTokens`
    collection keyed by `userId`) so they can be individually or
    wholesale revoked — required for "disable account" (§Users) and for
    "log out of all devices."
  - Transport: refresh token in an `httpOnly`, `Secure`, `SameSite=Strict`
    cookie. Access token in the response body, held in memory on the
    frontend (not `localStorage`) to limit exposure to XSS.
- **Login**: `POST /api/auth/login` accepts email **or** phone (the
  frontend's `AuthContext.login` already treats both as valid identifiers)
  plus password. On success, issues both tokens and updates `lastLoginAt`.
- **Patient self-registration and "link to existing patient"** follow the
  dedup flow in [ARCHITECTURE.md §7](ARCHITECTURE.md#7-patient-identity-model) —
  authentication-relevant because linking a new login to an existing MRN is,
  in effect, granting that login access to that patient's entire clinical
  history, so the match must be verified server-side (phone/email must
  match the target record), never trusted from client input alone.

## Authorization

Covered in full in [AUTHORIZATION-MATRIX.md](AUTHORIZATION-MATRIX.md):
RBAC with per-user overrides, resolved per request, plus row-level
patient-scoping. Every route declares its required permission(s) in its
`routes.js`; there is no route without an explicit auth requirement (default
deny, not default allow).

## Input & API validation

- Every route validates its request body/query/params against a schema
  (`zod`) in module-local `validation.js`, run as middleware **before** the
  controller executes. Reject with `400` and a field-level error list on
  failure — never let unvalidated input reach a service or model.
- Mongoose schemas double as a second layer of validation (type coercion,
  required fields, enum constraints) — defense in depth, not the primary
  gate.
- All patient-facing free-text fields (consultation notes, task
  descriptions, nursing notes) are stored as-is (Mongoose auto-escapes for
  storage) and **HTML-escaped at render time by the frontend**, not
  sanitized/stripped server-side — stripping content is a data-integrity
  risk in a clinical record; escaping at render is the correct place to
  neutralize XSS.

## MongoDB injection protection

- Mongoose's query builders (`Model.find({ field: value })`) parameterize
  automatically — the app never constructs a query object by interpolating
  raw request input into an operator position.
- `express-mongo-sanitize` middleware strips any request key starting with
  `$` or containing `.` before it reaches a controller, closing the classic
  `{"email": {"$gt": ""}}` login-bypass class of attack.
- No `$where`, no raw JS execution against the DB, ever.

## Rate limiting & brute-force protection

- `express-rate-limit`, applied globally (e.g. 300 req/15 min per IP) and
  more tightly on `/api/auth/login` and `/api/auth/register-patient`
  specifically (e.g. 10 attempts/15 min per IP+identifier pair) — these are
  the two endpoints an attacker would actually want to brute-force.
- After 5 consecutive failed logins for one account, add a short
  account-level cooldown (progressive backoff) independent of the IP-based
  limiter, so distributed attempts against one account are still slowed.
- Failed-login attempts are logged (not to `auditLogs`, which is for
  authenticated actions — to application logs) with enough detail to spot a
  credential-stuffing pattern, without logging the attempted password.

## CORS & security headers

- CORS: allow-list of known frontend origins only (production domain +
  local dev), `credentials: true` (needed for the refresh-token cookie), no
  wildcard.
- `helmet` for standard headers: `Content-Security-Policy`,
  `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Strict-Transport-Security` (once HTTPS is confirmed at the edge — see
  below), `Referrer-Policy: no-referrer`.

## Cookies

- Only the refresh token uses a cookie (`httpOnly`, `Secure`, `SameSite=Strict`,
  scoped path `/api/auth/refresh`). Nothing else the frontend needs is
  cookie-based — access token and all other data go through normal
  `Authorization: Bearer` headers / response bodies.

## File upload validation & access

Full detail in [FILE-STORAGE.md](FILE-STORAGE.md). Summary:

- Allow-listed MIME types + extensions (PDF, JPEG, PNG — matching
  `src/services/fileStorage.js`'s existing `ACCEPTED_TYPES`), enforced
  server-side (the frontend's check is a UX nicety, not a security
  boundary).
- Server-side size cap (recommend 10MB for radiology images — the
  frontend demo's 2MB is a data-URL/localStorage constraint that doesn't
  apply once files go to real storage).
- Files are **never** served from a public Storage bucket URL. Access goes
  through the backend, which checks the requesting user's permission for
  that file's patient before minting a short-lived signed URL.

## Brute-force & error handling

- Generic error messages for anything auth-related ("Invalid credentials")
  — never reveal whether the email/phone exists.
- A global Express error-handling middleware catches every thrown/rejected
  error, logs the full detail server-side, and returns a sanitized message
  + stable error code to the client — stack traces and internal messages
  never reach a response body in production (`NODE_ENV=production` gate).
- Every error response follows one shape: `{ error: { code, message,
  fields? } }`, so the frontend can handle failures consistently.

## Logging

- Structured application logs (`pino` or similar), JSON, shipped to
  stdout — container/host-level log aggregation handles retention, not the
  app itself.
- **Never log**: passwords, PINs, tokens, full request bodies for
  auth/billing routes, file contents.
- Audit logs (below) are a *separate*, domain-specific log — not to be
  confused with operational/application logs.

## Audit logging

- Append-only `auditLogs` collection ([DATABASE-SCHEMA.md §17](DATABASE-SCHEMA.md#17-operational-tasks-notifications-files-followups-auditlogs-counters)),
  written by `middleware/audit.js` wrapping every action listed in
  [AUTHORIZATION-MATRIX.md §6](AUTHORIZATION-MATRIX.md#6-audited-actions).
- No route or role — including admin — has a `DELETE` on `auditLogs`.
  There is no `audit.delete` permission in the catalog at all, by design.
  If audit records ever need to age out, that's a scheduled retention job
  run outside the application's own permission system, not an
  admin-reachable API action.
- Updates capture `before`/`after` snapshots of the changed fields only
  (not the whole document), keeping entries small and diff-readable.

## Secret management & environment variables

- All secrets (`MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`,
  `FIREBASE_SERVICE_ACCOUNT_*`, etc.) come from environment variables,
  loaded once at boot (`config/env.js`), validated present-and-non-empty at
  startup — the app refuses to boot with a missing required secret rather
  than failing confusingly later.
- `.env` is git-ignored; a committed `.env.example` documents every required
  variable name with a placeholder value, never a real one.
- JWT access and refresh secrets are distinct values, so rotating one
  doesn't require rotating the other.
- Firebase Admin SDK credentials are the service-account JSON, never the
  client SDK config (that stays out of the backend entirely — see
  [FILE-STORAGE.md](FILE-STORAGE.md)).

## HTTPS

The app assumes TLS termination happens in front of it (load balancer /
reverse proxy / hosting platform), not in Node itself. `app.set('trust
proxy', 1)` so `req.secure` and rate-limiting IP detection work correctly
behind that proxy. `Strict-Transport-Security` is only sent once HTTPS is
confirmed active, to avoid locking out an environment mid-setup.

## Billing security

The frontend's 5-minute inactivity lock (`src/hooks/useInactivityLock.js`,
`BillingLockOverlay.jsx`) is explicitly a client-side UX affordance today —
its own code comment says so. Production makes the underlying protection
real, independent of whether the frontend timer fires:

1. **Short-lived elevated session for billing actions.** The access token's
   15-minute expiry already limits exposure; billing-sensitive endpoints
   (`billing.payment`, `billing.refund`) additionally require the token to
   have been issued or refreshed within the last 5 minutes
   (`tokenIssuedAt` claim checked in `middleware/requireFreshAuth.js`). A
   token older than that is rejected with `401 REAUTH_REQUIRED`, which is
   what the frontend's lock overlay maps to.
2. **Re-authentication via PIN.** Resuming after a billing lock re-verifies
   against `POST /api/auth/reauth` with the user's password **or** their
   `pin` (mirrors `BillingLockOverlay.jsx`'s existing UI, made real: today
   it checks `value === currentUser.password || value === currentUser.pin`
   client-side against plaintext held in frontend state — production
   checks the hash server-side and only extends token freshness on
   success). PINs are numeric, short, and therefore rate-limited more
   aggressively than password login (e.g. 5 attempts before a cooldown).
3. **Billing actions are always audited** (§Audit logging), including
   failed re-auth attempts on a billing-locked session.
4. **Payments and refunds are amount-immutable after creation** — no
   `PATCH` on a `payments` document; a correction is a new, audited
   transaction (e.g. a refund references the original payment by ID), never
   an edit of history.

## Sensitive data protection

- PII/PHI fields (patient contact info, passport ID, diagnosis, lab/
  radiology results) are never included in application logs or error
  messages.
- API responses are shaped per-endpoint (explicit response DTOs), not
  `res.json(mongooseDoc)` — this both avoids leaking fields like
  `passwordHash` by accident and keeps the response contract stable even if
  the schema grows a field later.
- MongoDB Atlas: encryption at rest (Atlas default) and in transit (TLS,
  Atlas default) — no additional field-level encryption is introduced
  unless a future compliance requirement calls for it; over-engineering
  this now isn't warranted for the current scope.
