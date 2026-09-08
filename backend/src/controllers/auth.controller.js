import * as authService from '../services/authService.js';
import * as auditService from '../services/auditService.js';
import { AUTH_ACTIONS } from '../config/auditActions.js';
import { sendSuccess, sendError } from '../utils/ApiResponse.js';
import { env } from '../config/env.js';

const REFRESH_COOKIE_NAME = 'refreshToken';
// Scoped to /api/auth (not just /api/auth/refresh) so the browser also
// sends it on POST /api/auth/logout — a cookie's Path attribute only
// matches that path and its subpaths, and /logout is a sibling of
// /refresh, not a subpath of it.
const REFRESH_COOKIE_PATH = '/api/auth';

// Issue 2 fix (root cause, confirmed live against the deployed backend):
// frontend and backend are on different domains in production (Netlify +
// Render) — a `SameSite=Strict`/`Lax` cookie is never sent on a cross-site
// `fetch()`, only on same-site top-level navigations, so POST
// /api/auth/refresh always arrived with no cookie, and a page reload
// (which wipes the in-memory access token — see api/client.js) had
// nothing to restore the session from.
//
// This was previously gated on `env.isProduction` (NODE_ENV==='production'),
// but a live probe of the deployed instance
// (https://shafran-hms-1.onrender.com) showed NODE_ENV is NOT actually set
// to "production" there (confirmed by the error handler leaking full stack
// traces with server filesystem paths to an unauthenticated caller — see
// middleware/errorHandler.js, also gated on the same flag) — so the
// `sameSite: 'none'` branch never actually activated in the real
// deployment despite the code being correct. Rather than depend on a
// single environment variable that has already been proven unreliable in
// this exact deployment, `secure`/`sameSite` are now derived from the
// actual request's transport security (`req.secure`) instead — reliably
// correct behind Render's proxy since `trust proxy` is already configured
// in app.js, so `req.secure` reflects the real `X-Forwarded-Proto` the
// platform sends, independent of whether NODE_ENV was ever set. Local dev
// (plain HTTP, no proxy) still gets `Strict`, unchanged.
//
// Separately, and out of scope for this file: NODE_ENV=production should
// still be set on the real deployment — other code (e.g. errorHandler.js's
// stack-trace suppression) depends on it too and this fix doesn't cover that.
const refreshCookieOptions = (req) => ({
  httpOnly: true,
  secure: req.secure,
  sameSite: req.secure ? 'none' : 'strict',
  path: REFRESH_COOKIE_PATH,
  maxAge: env.jwt.refreshExpiresInMs,
});

export const login = async (req, res, next) => {
  try {
    const { accessToken, refreshToken, user } = await authService.login(req.body, req.ip);
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, refreshCookieOptions(req));
    sendSuccess(res, { data: { accessToken, user } });
  } catch (err) {
    next(err);
  }
};

export const refresh = async (req, res, next) => {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
    const { accessToken, refreshToken } = await authService.refresh(rawToken, req.ip);
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, refreshCookieOptions(req));
    sendSuccess(res, { data: { accessToken } });
  } catch (err) {
    next(err);
  }
};

export const logout = async (req, res, next) => {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
    await authService.logout(rawToken);
    await auditService.record({ actor: req.user, action: AUTH_ACTIONS.LOGOUT, resourceType: 'auth' });
    res.clearCookie(REFRESH_COOKIE_NAME, { path: REFRESH_COOKIE_PATH });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
};

export const me = async (req, res, next) => {
  try {
    const user = await authService.getCurrentUser(req.user.id);
    sendSuccess(res, { data: { user } });
  } catch (err) {
    next(err);
  }
};

export const registerPatient = async (req, res, next) => {
  try {
    const result = await authService.registerPatient(req.body);
    if (result.status === 'duplicate') {
      // 409, not 200 — the client must explicitly resubmit with
      // createNewAnyway to bypass, per ARCHITECTURE.md §7: never silently
      // create a duplicate, never silently merge.
      return sendError(res, {
        statusCode: 409,
        message: 'A matching patient record already exists',
        data: { candidate: result.candidate },
      });
    }
    sendSuccess(res, { statusCode: 201, data: { patient: result.patient, user: result.user } });
  } catch (err) {
    next(err);
  }
};

export const linkPatientAccount = async (req, res, next) => {
  try {
    const { patient, user } = await authService.linkPatientAccount(req.body);
    sendSuccess(res, { statusCode: 201, data: { patient, user } });
  } catch (err) {
    next(err);
  }
};
