// Centralized audit action catalog (§3). Extensible by design — the
// canonical vocabulary for actions that originate in *this* step (auth
// events, admin user-management, audit access itself), plus every
// action string every prior module's service already calls
// `auditLog(action, meta)` with (CREATE_PATIENT, FINALIZE_CONSULTATION,
// VERIFY_LAB_RESULT, DISPENSE_MEDICINE, CREATE_BILL, RECORD_PAYMENT,
// TRANSFER_HOSPITAL_INVENTORY, ASSIGN_TASK, ...). `AuditLog.action` is a
// plain trimmed string, not a Mongo enum — with ~90 action strings
// already established across 16 service files before this step even
// began, hard-enumerating every one and keeping it in lockstep with
// every future module would be exactly the kind of unnecessary
// infrastructure the task briefs have repeatedly warned against. This
// catalog is the reference list for what a NEW call site should name
// its actions, not a runtime-enforced allowlist.

export const AUTH_ACTIONS = {
  LOGIN: 'AUTH_LOGIN',
  LOGIN_FAILED: 'AUTH_LOGIN_FAILED',
  LOGIN_LOCKED: 'AUTH_LOGIN_LOCKED_ACCOUNT',
  LOGOUT: 'AUTH_LOGOUT',
  TOKEN_REFRESH: 'AUTH_TOKEN_REFRESH',
};

export const USER_MANAGEMENT_ACTIONS = {
  CREATE_USER: 'CREATE_USER',
  UPDATE_USER: 'UPDATE_USER',
  DISABLE_USER: 'DISABLE_USER',
  ENABLE_USER: 'ENABLE_USER',
  CHANGE_USER_ROLE: 'CHANGE_USER_ROLE',
  CHANGE_USER_PERMISSION: 'CHANGE_USER_PERMISSION',
  RESET_USER_PERMISSIONS: 'RESET_USER_PERMISSIONS',
  RESET_USER_CREDENTIALS: 'RESET_USER_CREDENTIALS',
};

export const AUDIT_ACCESS_ACTIONS = {
  VIEW_AUDIT_LOGS: 'VIEW_AUDIT_LOGS',
  VIEW_AUDIT_LOG_DETAIL: 'VIEW_AUDIT_LOG_DETAIL',
};

// Fields that must never appear in `AuditLog.metadata`/`previousState`/
// `newState`, even if a caller accidentally includes them in the `meta`
// object passed to auditLog() — the redaction whitelist described in
// §2/§7. Matched case-insensitively against object key names at every
// nesting level.
export const REDACTED_METADATA_KEYS = new Set([
  'password',
  'passwordhash',
  'temppassword',
  'pin',
  'accesstoken',
  'refreshtoken',
  'token',
  'tokenhash',
  'apikey',
  'privatekey',
  'firebase_private_key',
  'client_secret',
  'clientsecret',
  'cvv',
  'cardnumber',
  'cardnum',
  'authorization',
  'cookie',
]);
