# Shafran Hospital — HMS

A realistic, click-through frontend for the Shafran Hospital Management
System, now being progressively connected to the real Node/Express +
MongoDB backend in `backend/` (Steps 1-13 of the build roadmap).

**Current state (Step 14 — Frontend API Integration, in progress):**
Authentication, Patients, Appointments/Visits, and Admin User Management
are wired to the real backend. Every other module (Lab, Radiology,
Pharmacy, IPD/Nursing, Billing, Hospital Inventory, Tasks, Notifications,
Audit, and the Doctor/Patient-portal views) still runs on the original
in-memory demo store (`src/demo/store/`) pending its own integration
pass — see "Module integration status" below.

## Getting started

You need **both** the backend and frontend running.

**1. Backend** (see `backend/README.md` for full setup):

```bash
cd backend
npm install
cp .env.example .env   # fill in a real MongoDB URI, JWT secrets, etc.
npm run seed:admin
npm run dev             # listens on http://localhost:5000 by default
```

**2. Frontend**, from the repo root:

```bash
npm install
cp .env.example .env    # VITE_API_BASE_URL defaults to http://localhost:5000/api || https://shafran-hms-1.onrender.com/api
npm run dev              # http://localhost:5173
```

The backend's default `CLIENT_URL` (`http://localhost:5173`) already
matches Vite's default port, so local CORS works with no extra
configuration.

## Logging in

There are no built-in demo accounts anymore — login now authenticates
against the real backend. Create your first account via
`npm run seed:admin` in `backend/` (reads `ADMIN_EMAIL`/`ADMIN_PASSWORD`
from `backend/.env`), then use the Admin's **Users** page
(`/admin/users`) to create Reception/Doctor/Lab/etc. accounts, or use
the "Create Patient Account" link on the login screen to self-register
as a patient.

## Module integration status

| Module | Status |
|---|---|
| Authentication (login/logout/session restore) | ✅ Real API |
| Patients (search, register, profile) | ✅ Real API |
| Appointments (create, status, reschedule) | ✅ Real API |
| Admin → Users (list, create, role/status, credential reset) | ✅ Real API |
| Everything else (Lab, Radiology, Pharmacy, IPD/Nursing, Billing, Hospital Inventory, Tasks, Notifications, Audit, Doctor/Patient-portal views) | 🔶 Still on the in-memory demo store |

For a still-mock-store module, refreshing the page or logging in as a
different role does **not** reset it to fake defaults on its own — it
just isn't reading from the real backend yet. Connecting the remaining
modules follows the same pattern already established for Patients/
Appointments (see "Frontend architecture" below) and is picked up in a
later pass.

## Frontend architecture

```
src/
  api/            Centralized API layer (Step 14 §1)
    client.js       fetch wrapper: base URL, auth header, credentials,
                     timeouts, 401 refresh-then-retry, error normalization
    errors.js        ApiError/NetworkError/TimeoutError + field-error mapping
    authService.js   /api/auth/*
    patientService.js
    appointmentService.js
    userService.js   Admin user management (Step 13)
  demo/
    store/AuthContext.jsx   Real session state (kept at this path — see
                             its own file header — 24+ existing files
                             import `useAuth` from here)
    data/, store/reducer.js, actions.js, seed.js
                             The remaining in-memory demo store, still
                             backing every not-yet-integrated module
  components/     Shared UI: layout, forms, tables, modals, etc.
  pages/          One folder per role
  utils/          Date formatting, permission/role labels, object helpers
```

**Auth**: `useAuth()` (from `src/demo/store/AuthContext.jsx` — the path
predates this step and was kept to avoid a 24-file import churn for a
pure rename) exposes `currentUser`, `loading`, `login`, `logout`,
`hasPermission`, `hasAnyPermission`. The access token lives in memory
only (never `localStorage`); session restoration on page load/reload
trades the backend's httpOnly refresh cookie for a fresh access token
via a single de-duplicated call (`client.js`'s `refreshSession()` —
necessary because the backend's refresh token is single-use/rotating,
and React 18 StrictMode double-invokes effects in development).

**Route protection**: `RequireRole` checks both authentication (logged
in?) and, optionally, a specific permission
(`<RequireRole role="admin" permission="users.view">`). This is UX
protection only — the backend's own `requireAuth`/`requirePermission`
middleware is the actual security boundary; the frontend never trusts a
locally-cached permission list as authoritative.

**Error handling**: every service function throws a typed `ApiError` /
`NetworkError` / `TimeoutError` (`src/api/errors.js`); pages catch these
and show `getErrorMessage(err)` via the existing `Toast` component, and
`err.fieldErrorMap()` for validation errors maps directly onto form
fields.

**Server-authoritative values**: MRNs, appointment status transitions,
and (for later modules) bill totals/stock quantities are never computed
or trusted client-side — the frontend always renders whatever the
backend response says, even after an optimistic-feeling action.

## "DEMO FORWARD"

A holdover button in the header from the original demo build. It only
still affects modules that remain on the in-memory store — it never
touches real backend data for Patients/Appointments/Users. Left in
place per Step 14's "no demo-forward expansion" boundary, not extended
to any new module.

## Environment variables

See `.env.example` at the repo root (frontend) and `backend/.env.example`
(backend). Frontend env vars are **not secrets** — `VITE_API_BASE_URL` is
the only one — and are bundled into the browser build. Every actual
secret (DB credentials, JWT signing secrets, Firebase Admin keys) lives
only in `backend/.env`, which is never bundled into the frontend and is
gitignored.
