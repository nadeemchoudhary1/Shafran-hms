# Shafran HMS — File Storage (Firebase Storage)

Status: design only. This is the production-side half of the seam the
frontend already built for it — `src/services/fileStorage.js` wraps every
upload/read through `uploadFile()`/`getFileUrl()` specifically so the
underlying implementation (today: `FileReader` → base64 data URL, kept in
`localStorage`) can be swapped without touching any calling code (Radiology
pages, the reducer, etc.). This document is what that module becomes.

## 1. What goes where

- **MongoDB (`files` collection, [DATABASE-SCHEMA.md §17](DATABASE-SCHEMA.md#17-operational-tasks-notifications-files-followups-auditlogs-counters))**:
  metadata only — name, mime type, size, storage path, uploader, owning
  patient/visit, and a polymorphic `relatedType`/`relatedId` pointer (a
  radiology report, a lab report, or a general patient document).
- **Firebase Storage**: the binary itself. The backend is the only thing
  that ever calls the Firebase Admin SDK — the frontend never talks to
  Firebase directly, and never receives a Firebase config/API key. Every
  upload and every download goes through the Express API, which is what
  makes per-file authorization possible at all (§4).

## 2. Storage path strategy

```
patients/{patientId}/{relatedType}/{fileId}-{sanitizedFileName}
```

Example: `patients/64f0.../radiologyReport/64f1...-chest-xray-baseline.png`

Rationale:
- Namespacing by `patientId` first makes it trivial to bulk-export or
  bulk-delete one patient's files (a real operational need — GDPR-style
  data requests, patient record transfer) without a Storage-side query.
- `{fileId}-` prefix guarantees uniqueness even if two files share a
  filename, without needing to reject or silently rename user uploads.
- No further nesting by department/role — `relatedType`/`relatedId` in
  Mongo already answers "what is this file for"; the Storage path only
  needs to answer "which patient does this belong to," so access checks
  and cleanup stay simple.

## 3. File metadata (recap of the `files` schema)

| Field | Notes |
|---|---|
| name | Original filename, sanitized (strip path separators, control chars) |
| mimeType, size | Validated against the allow-list/cap below before upload is accepted |
| storagePath | The path described in §2 |
| uploadedBy | `ref users` — who uploaded it |
| patientId | Every file is patient-scoped — there is no unowned file |
| visitId | Optional, when the file belongs to one specific encounter |
| relatedType | `radiologyReport, labReport, patientDocument, other` |
| relatedId | Resolved by `relatedType` (e.g. the `radiologyReports._id`) |

## 4. Access control — files are never public

Firebase Storage security rules deny all public read/write; every object is
private to the Admin SDK. A client never receives a Storage URL it can hand
to someone else and have it work indefinitely. The flow is:

1. Frontend requests `GET /api/files/:id/url`.
2. Backend loads the `files` document, checks the caller's permission for
   that file's `patientId` — the same `patients.view`-style row-level check
   used everywhere else (patient role: must be their own `patientId`;
   clinical roles: must have a relevant order/report/relationship to that
   patient, per [AUTHORIZATION-MATRIX.md §4](AUTHORIZATION-MATRIX.md#4-row-level-resource-instance-authorization)).
3. On success, the backend calls the Admin SDK to mint a **signed URL**
   scoped to that object, expiring in a short window (recommend 5 minutes —
   long enough to load an image/PDF in the browser, short enough that a
   leaked link is useless shortly after).
4. The frontend uses that signed URL directly for the `<img src>`/`<a
   href>` (no need to proxy the actual bytes through Express) — this
   preserves `getFileUrl()`'s existing contract of "give me something to
   put in a src/href," it's just an async, time-boxed value instead of a
   permanent data URL.

Uploads follow the same shape in reverse: `POST /api/files` receives the
file (multipart, streamed, not buffered fully in memory for anything above
a few MB), validates it (§5), writes it to Storage via the Admin SDK, then
creates the `files` metadata document — the object never lands in Storage
without a corresponding, permission-checked metadata record, so there's
never an orphaned-but-guessable file.

## 5. Allowed file types & size limits

| | Value | Source |
|---|---|---|
| Allowed MIME types | `application/pdf`, `image/jpeg`, `image/png` | Matches `ACCEPTED_TYPES` in `src/services/fileStorage.js` exactly — no new types introduced without a reason |
| Allowed extensions | `.pdf`, `.jpg`, `.jpeg`, `.png` | Checked in addition to MIME type (a mismatched extension/MIME is rejected — cheap malware-masquerade defense) |
| Max size | 10 MB | The frontend demo's 2MB cap is a `localStorage`/data-URL artifact, not a real constraint — 10MB comfortably covers a radiology image or a multi-page scanned PDF. Raise only if a real use case needs it |

Both checks happen **server-side**, on the actual uploaded bytes/headers —
the frontend's `isAcceptedFile()` check stays as a UX nicety (fail fast,
friendly error) but is never trusted as the security boundary.

## 6. Ownership & ordering guarantee

A file's `patientId` is set once, at upload, from the authenticated
request's context (the order/report/visit being attached to, or the
uploading staff member's explicit patient selection) — never from
unvalidated client input alone. A file cannot be re-parented to a different
patient after upload; correcting a misattached upload means deleting it and
re-uploading against the right patient, which keeps the audit trail (a
`REMOVE_FILE` + a new upload) honest instead of a silent field edit.

## 7. Deletion

`DELETE /api/files/:id` requires `files.remove` (radiology and admin, per
the default matrix) and is audited (`REMOVE_FILE`, matching
`REMOVE_FILE` already in `reducer.js` today). Deleting removes both the
Storage object (via Admin SDK) and the Mongo metadata document in the same
request — no soft-delete/orphan-cleanup job is needed at this scale, since
deletion is a rare, deliberate, permission-gated action, not a bulk or
automated one.

## 8. What's explicitly out of scope

- No client-side direct-to-Storage upload (Firebase client SDK upload
  tokens) — every upload goes through Express so validation and metadata
  creation are atomic with the actual storage write. Simpler to reason
  about, and file volume here (staff-driven clinical documents, not
  user-generated media at scale) doesn't need the extra complexity of
  direct browser-to-Storage uploads.
- No image transformation/thumbnailing pipeline. Radiology images are
  displayed at their uploaded resolution; if thumbnailing becomes a real
  performance need later, it's a Cloud Function trigger on Storage writes,
  added without changing this document's access-control model.
- No CDN/public bucket variant "for performance" — every file here is PHI;
  correctness of access control outranks marginal latency.
