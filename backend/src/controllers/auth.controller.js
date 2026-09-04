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

const refreshCookieOptions = () => ({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: 'strict',
  path: REFRESH_COOKIE_PATH,
  maxAge: env.jwt.refreshExpiresInMs,
});

export const login = async (req, res, next) => {
  try {
    const { accessToken, refreshToken, user } = await authService.login(req.body, req.ip);
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, refreshCookieOptions());
    sendSuccess(res, { data: { accessToken, user } });
  } catch (err) {
    next(err);
  }
};

export const refresh = async (req, res, next) => {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
    const { accessToken, refreshToken } = await authService.refresh(rawToken, req.ip);
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, refreshCookieOptions());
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
