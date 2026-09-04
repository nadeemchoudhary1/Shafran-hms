import { AsyncLocalStorage } from 'node:async_hooks';

// Lets deeply-nested service calls (which only ever receive `actor` /
// plain ids, never `req`) attach request-scoped metadata to an audit
// record without threading `req` through every function signature —
// see middleware/requestContext.js (sets it) and services/auditService.js
// (reads it). Purely additive/best-effort: absent context (a script, a
// seed run, a test that doesn't go through the middleware) just means
// those fields are omitted, never an error.
const storage = new AsyncLocalStorage();

export const runWithRequestContext = (context, fn) => storage.run(context, fn);

export const getRequestContext = () => storage.getStore() || {};
