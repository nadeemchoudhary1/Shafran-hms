// Centralized, safe translation helpers for backend-stored enum-like
// values that must never be rendered raw to the user (i18n completion —
// Phase 9/11/12/13). Each helper takes the `t` function from
// useTranslation() and the raw backend value, and returns a translated
// label — or, for any value not in the known mapping (a department not
// yet catalogued, a future enum addition), the original raw value
// unchanged. This is the "safe fallback" the task requires: an unknown
// value is displayed as-is rather than crashing or showing a raw
// translation key like "departments.undefined".
//
// IMPORTANT: these helpers only affect the user-facing label. The
// underlying stored value (patient.gender, order.priority,
// user.department, ...) is never modified — see each call site.

const GENDER_KEYS = new Set(['Male', 'Female', 'Other'])
export const translateGender = (t, value) => (value && GENDER_KEYS.has(value) ? t(`gender.${value}`) : value ?? '—')

const PRIORITY_KEYS = new Set(['Routine', 'Urgent', 'STAT', 'Low', 'Medium', 'High'])
export const translatePriority = (t, value) => (value && PRIORITY_KEYS.has(value) ? t(`priority.${value}`) : value ?? '—')

// Known department/location free-text values seen across the seed data,
// demo store and hospital-inventory/user records (backend has no
// department code field — see Phase 13's explicit instruction not to
// change the reference-data model for this). Any department string not
// in this map (a newly added one, a typo, hospital-specific naming)
// safely falls back to the original backend value instead of a raw
// translation key.
const DEPARTMENT_KEYS = new Set([
  'Administration', 'Billing', 'Cardiology', 'Emergency', 'General',
  'General Medicine', 'General Ward', 'Housekeeping', 'IPD', 'IT',
  'Laboratory', 'Nursing', 'Nursing/Ward', 'OPD', 'Oncology', 'Pediatrics',
  'Pharmacy', 'Private Ward', 'Radiology', 'Reception', 'Store',
  'Store Room', 'Ward',
])
export const translateDepartment = (t, value) => (value && DEPARTMENT_KEYS.has(value) ? t(`departments.${value}`) : value ?? '—')
