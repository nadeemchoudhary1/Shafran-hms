# Shafran HMS — Security Audit Report (Step 15)

Scope: full-system security review and hardening pass across the
backend (Steps 1-13), the frontend integration (Step 14), and
deployment/production configuration. Performed against the actual
repository, not the original design documents. See
[docs/backend/SECURITY.md](backend/SECURITY.md) for the corresponding
corrected architecture document.

No secrets are reproduced anywhere in this report, per the audit
instructions — findings involving a real credential identify the file
only.

---

## Findings

### HIGH

**H-1. Live bearer tokens and refresh-token cookies were written to
application logs in full plaintext on every request.**
- **Affected area**: `backend/src/utils/logger.js`, every request via
  `pino-http`'s default request/response serializers.
- **Risk**: `pino-http`'s default req/res log objects include the full
  request headers. Without redaction, every log line for every
  authenticated request contained a live `Authorization: Bearer <JWT>`
  and, on `/api/auth/refresh` calls, the raw refresh-token cookie value.
  Anyone with read access to server logs (log aggregation service,
  compromised log-shipping pipeline, misconfigured log storage) could
  extract a live session token and impersonate that user for the
  token's remaining validity window. This was directly observed in this
  project's own development logs during the audit.
- **Fix applied**: `redact` configuration added to the base `pino()`
  logger (`req.headers.authorization`, `req.headers.cookie`,
  `res.headers["set-cookie"]`, plus a defense-in-depth pass for common
  secret-shaped field names one level deep). Applies to both
  `pino-http`'s auto-generated log lines and any manual `logger.info()`
  call.
- **Regression test**: `test/security-hardening.test.js` ("Logger
  redacts Authorization/Cookie headers...") — asserts against the
  actual exported redact config, not a hand-copied duplicate, and
  confirmed live in real request logs during the same test run.
- **Verification status**: ✅ Fixed and verified (unit test + observed
  in live server logs post-fix).

---

### MEDIUM

**M-1. `react-router`/`react-router-dom` carries an open-redirect and
SSR-hydration-constructor-injection advisory affecting all versions up
to 7.17.0.**
- **Affected area**: frontend dependency (`package.json`).
- **Risk**: [GHSA-wrjc-x8rr-h8h6](https://github.com/advisories/GHSA-wrjc-x8rr-h8h6)
  (open redirect via backslash in `<Link>`/`useNavigate`) and
  [GHSA-337j-9hxr-rhxg](https://github.com/advisories/GHSA-337j-9hxr-rhxg)
  (SSR hydration constructor injection). This app is a client-side-only
  SPA (no SSR), so the second advisory does not apply. The first was
  reviewed against this codebase specifically: every `navigate()`/`<Link
  to>` call site in `src/` was audited, and none constructs its
  destination from unsanitized external input — every destination is
  either a hardcoded route or a template string built from a database
  record id (`/reception/patients/${patient._id}`, etc.). The one
  dynamic redirect target (`location.state?.from` on the login page)
  only ever originates from this app's own `RequireRole` component, not
  from an attacker-controlled URL fragment.
- **Fix applied**: patched to the latest version within the existing
  `^6.26.0` semver range (6.30.4 → 6.30.6) via `npm audit fix` — free,
  non-breaking, verified with a full production build.
- **Not fixed**: the advisory's fixed range starts at 7.18.0, a major
  version jump (react-router v6 → v7). Given (a) low practical
  exploitability in this specific codebase (see above), (b) the
  explicit Step 15 instruction to avoid breaking-change upgrades "just
  to get a newer version," and (c) the router underpins all ~60 routes
  in the app, a v7 migration was deferred as a deliberate decision
  requiring its own dedicated, fully-tested pass rather than a rushed
  change in a hardening step.
- **Verification status**: ⚠️ Partially mitigated (patched to latest
  safe 6.x), residual risk assessed as low and documented; full fix
  requires a major-version migration, deferred.

**M-2. Row-level authorization for lab/pharmacist/radiology/nursing/
billing roles is field-level only, not worklist-scoped.**
- **Affected area**: `patientService.listPatients` and equivalent list
  endpoints across those five roles.
- **Risk**: a lab technician (for example) calling `GET /api/patients`
  receives every patient in the system — with a reduced field
  projection (no emergency contact, no registration channel, etc.), but
  the existence, name, MRN, and contact info of every patient, not only
  patients they have an active lab order for.
  `AUTHORIZATION-MATRIX.md` §4 originally specified the narrower
  "resolves only patients relevant to this caller's worklist" scoping.
- **Status**: known and documented since Step 3 (`backend/README.md`
  "Deviations": *"Row-level scoping for lab/pharmacist/radiology/
  nursing/billing is field-level only, not yet worklist-scoped ... a
  genuine gap ... called out here so it isn't mistaken for finished
  work"*). Re-confirmed still present during this audit. Implementing
  true worklist-scoping is a genuine per-module query-shape change (five
  different "what counts as this role's worklist" definitions), assessed
  as too large and insufficiently testable to attempt safely within a
  hardening-only step per the Step 15 brief's own instruction ("if a fix
  would require a major architectural decision, stop that specific
  change and clearly document it").
- **Verification status**: 📋 Documented, not fixed (deliberate,
  justified deferral).

**M-3. No dedicated rate limiter on the radiology file-upload endpoint.**
- **Affected area**: `POST /api/radiology/requests/:id/files`.
- **Risk**: file uploads are meaningfully more expensive than typical
  CRUD requests (larger payloads, disk buffering, an outbound Firebase
  Storage write) but previously shared only the generic global limiter
  (300 requests/15 min across the *entire* API surface) — an abusive
  caller could exhaust a disproportionate share of that budget, or
  drive up Storage costs, without tripping any upload-specific control.
- **Fix applied**: dedicated `uploadRateLimiter`
  (`middleware/authRateLimiter.js`, 60/15min per user id) added and
  wired into the upload route.
- **Verification status**: ✅ Fixed.

**M-4. No billing step-up re-authentication.**
- **Affected area**: `billing.payment`/`billing.refund` permission
  checks.
- **Risk**: the frontend's `BillingLockOverlay`/`useInactivityLock` is a
  client-side-only UX affordance (its own code predates this and says so
  in comments); the backend enforces these actions via the normal
  permission system only, not a short-lived elevated session tied to
  recent re-authentication. A stolen/reused access token for a billing
  user is usable for its full 15-minute lifetime with no additional
  friction.
- **Status**: known and documented since Step 10. Building real support
  (a `POST /api/auth/reauth` endpoint, PIN infrastructure, a
  freshness-checking middleware) is a genuine new authentication-adjacent
  feature — explicitly out of scope for a step whose own instructions
  forbid "a new authentication system" and "new HMS features."
- **Verification status**: 📋 Documented, not implemented (deliberate,
  justified deferral — would require new infrastructure this step's own
  boundaries prohibit).

---

### LOW

**L-1. `esbuild`/`vite` dev-server CORS advisory
([GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99)).**
- Affects the Vite **development server** only ("any website can send
  requests to the dev server and read the response") — has no bearing
  on the production static build, which was verified to contain no dev
  server at all. Fixing requires `vite@8` (breaking major upgrade).
  Deferred as low-impact (local dev machine only, requires the victim to
  be running `npm run dev` and browse to a malicious page
  simultaneously) and out of scope for a no-breaking-changes hardening
  pass.
- **Verification status**: 📋 Documented, accepted risk (dev-only).

**L-2. `firebase-admin`'s transitive `uuid` dependency carries a
moderate buffer-bounds-check advisory.**
- Pre-existing, already documented as an accepted risk since Step 7
  (`backend/README.md` "Deviations"): fixing requires `firebase-admin@14`
  (breaking major upgrade, untested); this codebase never calls the
  affected `uuid` v3/v5/v6 functions directly (`generateFileId()` uses
  `crypto.randomUUID()`), confining the exposure to `firebase-admin`'s
  own internals. Re-confirmed still accurate during this audit.
- **Verification status**: 📋 Documented, accepted risk (re-confirmed).

**L-3. A pre-existing test (`appointments-visits.test.js` #15,
"Walk-in appointment works") used a fixed same-day time slot, causing a
false-negative failure once the suite ran after that time of day.**
- Not a security issue, but a test-reliability issue surfaced during the
  Step 15 final-verification pass — a flaky test can mask a genuine
  future regression by training reviewers to expect and ignore failures.
- **Fix applied**: changed to a guaranteed-future day offset; the test
  no longer depends on wall-clock time of day.
- **Verification status**: ✅ Fixed.

---

### INFORMATIONAL

**I-1. `docs/backend/SECURITY.md` described the pre-implementation
design, not the system as actually built**, including at least one
feature (billing step-up re-authentication via `POST /api/auth/reauth`)
that was never implemented, and several details that diverged from the
real implementation (error response shape, refresh-cookie path, audit
log storage mechanism). Per this step's explicit "do not claim a
control is implemented unless it actually is" instruction, the document
has been rewritten to describe the actual system, with an honest "Known
limitations" section for M-2 and M-4 above.
- **Verification status**: ✅ Fixed (documentation only).

**I-2. MongoDB driver connection-error messages are logged via
`err.message`** (`config/db.js`). In rare edge cases some database
driver error messages can include partial connection details. Not
observed in practice in this project's logs (which show generic
"Initial MongoDB connection failed" / "MongoDB connection error"
messages), and `MONGODB_URI` itself is never logged directly. No action
taken — informational only.

---

## What was reviewed and found to already be correctly implemented

(Not re-listed as findings since no defect was found — recorded here so
this report reflects the full scope of the audit, not just what needed
fixing.)

- **Authentication**: bcrypt cost-12 hashing; password hashes never
  returned (`User.toJSON()` strips them unconditionally — confirmed
  across the entire existing test suite); rotating single-use refresh
  tokens; access-token-only session (no `localStorage`); `requireAuth`
  re-checks `isActive`/role/permissions from the database on every
  request, not from the token payload — verified with a new test proving
  a disabled user's still-unexpired token is rejected on its very next
  use, not just at next login.
- **Authorization**: every route file requires authentication (verified
  by an automated sweep of all 17 route files); every protected
  resource-fetching endpoint enforces row-level ownership; the
  `users.*`/`permissions.*` protected-permission-prefix guard was
  verified to cover the *entire* prefix (not just the one or two most
  obviously dangerous keys) with a new test; self-role/self-permission/
  self-disable protection and last-active-admin protection (Step 13)
  re-verified.
- **Input validation / mass assignment**: `zod` schemas strip unknown
  fields on every create/update endpoint; a new test confirms a
  create-user payload smuggling `isActive: false`,
  `permissionOverrides`, and `createdBy` has every one of those fields
  silently ignored.
- **NoSQL injection**: `express-mongo-sanitize` + per-field `zod`
  validation; `sanitizeFilter` deliberately not used (documented
  reasoning); spot-checked with an operator-injection query-string
  attempt.
- **File upload**: MIME + extension + magic-byte validation; private
  Firebase bucket with backend-mediated signed-URL access; Firebase
  Admin credentials confirmed environment-only, never in a response.
- **CORS / headers**: explicit origin allow-list (no wildcard);
  `helmet()` defaults; `SameSite=Strict` cookie + Bearer-header pattern
  closing CSRF for state-changing requests.
- **Rate limiting**: five distinct limiters, each sized to its endpoint
  (see updated SECURITY.md for the table); confirmed via code review
  none is so tight it would disrupt normal hospital operation.
- **Production error handling**: verified live against a real
  production-mode (`NODE_ENV=production`) server instance — a malformed
  request returns a clean message with no `stack` field in the response
  body at all.
- **Financial/pharmacy/IPD concurrency safety**: atomic
  conditional-update patterns for payments, stock, and bed assignment
  were re-reviewed; each module's own test suite already includes a real
  concurrent-request (`Promise.all`) test proving the invariant holds.
- **Secrets**: full-repository pattern scan (Mongo URI, Firebase
  service-account key markers, JWT-shaped strings) found the only match
  to be the developer's own gitignored `backend/.env`; confirmed via
  `git check-ignore` that it is excluded, and via `git log --all -p`
  that no `.env` file has ever been committed in this repository's
  history.

---

## Dependency audit result

| | Before | After |
|---|---|---|
| Backend (`npm audit`) | 8 moderate (firebase-admin → uuid transitive) | 8 moderate (unchanged — accepted risk, see L-2) |
| Frontend (`npm audit`) | 3 moderate, 1 high | 3 moderate, 1 high → 2 moderate, 1 high after patch (M-1 partially mitigated, L-1 documented) |

No critical or unaddressed-high-with-a-safe-fix-available vulnerability
remains. Both moderate/high items with a safe non-breaking fix available
were applied; both remaining items require a breaking major-version
dependency upgrade and were deliberately deferred with documented
reasoning, per this step's explicit "avoid introducing breaking changes
just to get a newer version" instruction.

## Final verification

- Backend test suite: **365/365 passing** (355 pre-existing + 10 new
  security-hardening tests), including a live concurrent-payment test
  and the new disabled-user-live-token-rejection test.
- Frontend production build (`npm run build`): succeeds, 174 modules,
  no errors, no secrets or dev-only URLs found in the bundle beyond the
  expected build-time `VITE_API_BASE_URL` (which is not a secret).
- Backend verified to start and serve correctly with `NODE_ENV=production`
  set, including the production error-response shape.
- No secrets in tracked files or git history (see Secrets audit above).
