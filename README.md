# Shafran Hospital — HMS Interactive Demo

A realistic, click-through frontend prototype of the Shafran Hospital
Hospital Management System. Every role operates on the **same shared
mock hospital state** — register a patient as Reception and they're
immediately visible to Doctor, Admin, and (once notified) Lab and
Pharmacy, exactly as the finished system will behave.

This is a **frontend-only demo**. There is no backend yet — all data
lives in memory and is mirrored to `localStorage` so it survives a
page refresh. See "Moving to production" below for how this plugs
into a real API later.

## Getting started

```bash
npm install
npm run dev
```

Then open the printed local URL (typically `http://localhost:5173`).

## Demo accounts

All accounts use the password `demo123`. The login screen has
tap-to-fill buttons for each one.

| Role          | Email                        |
|---------------|-------------------------------|
| Admin         | admin@shafran-demo.com        |
| Receptionist  | reception@shafran-demo.com    |
| Doctor        | doctor@shafran-demo.com       |
| Laboratory    | lab@shafran-demo.com          |
| Pharmacist    | pharmacy@shafran-demo.com     |
| Worker        | worker@shafran-demo.com       |
| Patient       | patient@shafran-demo.com      |

## Suggested walkthrough (matches the acceptance test)

1. **Reception** — register a new patient, then create an appointment for them.
2. **Doctor** — open the new appointment, review the patient, complete a
   consultation, order a lab test, create a prescription, then click
   **DEMO FORWARD** to simulate the requests reaching Lab and Pharmacy.
3. **Laboratory** — the order now appears; walk it through
   Pending → Sample Collected → Testing → Result Entered → Verify Report.
4. **Doctor** — the verified report is now visible on the patient chart.
5. **Pharmacist** — the prescription is now visible; select a batch and
   issue the medicine (inventory decreases live).
6. **Patient** — log in as the demo patient to see the appointment,
   consultation status, lab report, prescription and medicine status.
7. **Admin** — see the full patient journey, staff activity, audit trail
   and every open task.
8. **Worker** — see only assigned tasks and update their status; Admin
   sees the update reflected immediately.

## "DEMO FORWARD"

A temporary button in the header, unique to this demo build. It
simulates the *next external event* a role would normally receive from
another department (e.g. "Lab has received the new test request") —
it never completes another user's manual steps for them.

## Resetting the demo

Demo data persists in your browser's `localStorage`. To start over,
clear the `shafran-demo-state` and `shafran-demo-session` keys for
this site (e.g. via your browser's DevTools → Application → Local
Storage), then refresh.

## Project structure

```
src/
  demo/
    data/        Static mock reference data (users, patients, medicines, inventory)
    store/        Shared state: reducer, actions, auth, and the seed builder
  components/     Shared UI: layout, forms, tables, the patient chart, etc.
  pages/          One folder per role (reception, doctor, lab, pharmacy,
                   patient, worker, admin) plus the shared Login page
  utils/          Date formatting, ID generation, role labels/homes
```

## Moving to production

Every screen reads and writes through the `useActions()` hook
(`src/demo/store/actions.js`), which is the single seam between UI
and data. To connect this to a real Node/Express + MongoDB backend
later:

1. Replace `src/demo/store/reducer.js`'s in-memory transitions with
   API calls (e.g. inside `actions.js`, swap each `dispatch(...)` for
   a `fetch`/`axios` call, then update local state from the response).
2. Replace `src/demo/store/seed.js` with an initial data fetch.
3. Replace `AuthContext`'s dummy credential check with a real auth
   endpoint (JWT/session).

No page component needs to change, since they only ever call the
hook — never the mock arrays directly.
