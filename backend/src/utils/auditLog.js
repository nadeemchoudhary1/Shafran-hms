// Shared drop-in for every service's previous local
// `const auditLog = (action, meta) => logger.info(meta, action);`
// helper. Same call signature (`auditLog(action, meta)`), so every
// existing call site across the codebase needed no changes beyond
// swapping its local `const auditLog = ...` definition for this import —
// but every call now also persists to the AuditLog collection (redacted,
// enriched with request context) via auditService, instead of only
// going to the pino log stream. See services/auditService.js.
export { logCompat as auditLog } from '../services/auditService.js';
