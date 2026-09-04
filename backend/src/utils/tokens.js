import jwt from 'jsonwebtoken';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';

// Access token payload is intentionally minimal — { sub, role } only, no
// permissions/PII — permissions are resolved fresh per request so a
// permission change or account disable takes effect immediately rather than
// waiting for token expiry. Per AUTHORIZATION-MATRIX.md §1 / SECURITY.md.
export const signAccessToken = (user) =>
  jwt.sign({ sub: String(user._id), role: user.role }, env.jwt.accessSecret, {
    expiresIn: env.jwt.accessExpiresIn,
  });

export const verifyAccessToken = (token) => jwt.verify(token, env.jwt.accessSecret);

// Refresh tokens are high-entropy opaque random strings, not JWTs — only
// their SHA-256 hash is stored server-side, so a leaked database backup
// alone cannot be replayed as a live refresh token.
export const generateRefreshToken = () => randomBytes(48).toString('hex');

export const hashRefreshToken = (rawToken) => createHash('sha256').update(rawToken).digest('hex');

export const refreshTokenHashesMatch = (hashA, hashB) => {
  const bufA = Buffer.from(hashA, 'hex');
  const bufB = Buffer.from(hashB, 'hex');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
};

export const refreshTokenExpiryDate = () => new Date(Date.now() + env.jwt.refreshExpiresInMs);
