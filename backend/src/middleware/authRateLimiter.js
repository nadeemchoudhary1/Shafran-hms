import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { sendError } from '../utils/ApiResponse.js';

// Tighter limit than the global limiter, keyed by IP + attempted identifier
// so distributed attempts against many accounts from one IP are still
// caught, without one noisy account locking out every other IP-mate (e.g.
// an office NAT). Per SECURITY.md §Rate limiting & brute-force protection.
export const loginRateLimiter = rateLimit({
  windowMs: env.loginRateLimit.windowMs,
  max: env.loginRateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const identifier = String(req.body?.identifier || '').trim().toLowerCase();
    return `${req.ip}:${identifier}`;
  },
  handler: (req, res) => {
    sendError(res, { statusCode: 429, message: 'Too many login attempts, please try again later' });
  },
});

// Sensitive Admin user-management actions (§20 of the Step 13 task
// brief: credential reset, role changes, permission changes, disable/
// enable) — reuses the same express-rate-limit setup as every other
// limiter here rather than introducing a second framework. Keyed by the
// acting admin's user id (set by requireAuth, which always runs before
// this in every router that uses it) so it throttles per-admin abuse
// without one admin's mistakes locking out every other admin sharing an
// office IP.
export const sensitiveAdminActionLimiter = rateLimit({
  windowMs: env.adminActionRateLimit.windowMs,
  max: env.adminActionRateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || req.ip,
  handler: (req, res) => {
    sendError(res, { statusCode: 429, message: 'Too many administrative actions, please try again later' });
  },
});

// File uploads (Step 7 Radiology) are meaningfully more expensive than a
// typical CRUD request — larger payloads, disk buffering, an outbound
// Firebase Storage write — and were previously covered only by the
// generic global limiter (300/15min, shared with every other endpoint).
// Step 15 hardening §13: a dedicated, still-generous per-user budget so
// upload abuse can't consume the same allowance as normal browsing, and
// so a single noisy IP (shared clinic network) can't exhaust storage
// quota either.
export const uploadRateLimiter = rateLimit({
  windowMs: env.adminActionRateLimit.windowMs,
  max: env.adminActionRateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || req.ip,
  handler: (req, res) => {
    sendError(res, { statusCode: 429, message: 'Too many file uploads, please try again later' });
  },
});

// Public patient self-registration/account-linking endpoints — no session,
// so brute force / mass-registration is the primary risk. Same shape as
// loginRateLimiter, keyed by IP + the identifier being registered/linked.
export const registrationRateLimiter = rateLimit({
  windowMs: env.loginRateLimit.windowMs,
  max: env.loginRateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const identifier = String(
      req.body?.patientForm?.email || req.body?.patientForm?.phone || req.body?.accountForm?.email || '',
    )
      .trim()
      .toLowerCase();
    return `${req.ip}:${identifier}`;
  },
  handler: (req, res) => {
    sendError(res, { statusCode: 429, message: 'Too many registration attempts, please try again later' });
  },
});
