import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { ApiError } from '../utils/ApiError.js';
import { comparePassword } from '../utils/password.js';
import { computeEffectivePermissions } from '../utils/permissions.js';
import {
  signAccessToken,
  generateRefreshToken,
  hashRefreshToken,
  refreshTokenExpiryDate,
} from '../utils/tokens.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import * as auditService from './auditService.js';
import { AUTH_ACTIONS } from '../config/auditActions.js';
import * as patientService from './patientService.js';

const GENERIC_INVALID_CREDENTIALS = 'Invalid email/phone or password';

const sanitizeUser = async (user) => {
  const role = await Role.findOne({ key: user.role });
  const permissions = computeEffectivePermissions(role?.defaultPermissions, user.permissionOverrides);
  const plain = user.toJSON ? user.toJSON() : user;
  return { ...plain, effectivePermissions: permissions };
};

const issueTokenPair = async (user, ip) => {
  const accessToken = signAccessToken(user);

  const rawRefreshToken = generateRefreshToken();
  await RefreshToken.create({
    userId: user._id,
    tokenHash: hashRefreshToken(rawRefreshToken),
    expiresAt: refreshTokenExpiryDate(),
    createdByIp: ip,
  });

  return { accessToken, rawRefreshToken };
};

export const login = async ({ identifier, password }, ip) => {
  const normalized = identifier.trim().toLowerCase();
  const user = await User.findOne({
    $or: [{ email: normalized }, { phone: identifier.trim() }],
  }).select('+passwordHash +failedLoginAttempts +lockUntil');

  if (!user) {
    throw new ApiError(401, GENERIC_INVALID_CREDENTIALS, undefined, undefined, 'INVALID_CREDENTIALS');
  }

  if (user.lockUntil && user.lockUntil > new Date()) {
    logger.warn({ userId: String(user._id) }, 'Login attempt on locked account');
    await auditService.record({
      actor: { id: user._id, role: user.role },
      action: AUTH_ACTIONS.LOGIN_LOCKED,
      resourceType: 'auth',
      success: false,
      failureReason: 'Account locked',
    });
    throw new ApiError(429, 'Too many failed login attempts. Please try again later.', undefined, undefined, 'ACCOUNT_LOCKED');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Account is disabled. Contact your administrator.', undefined, undefined, 'ACCOUNT_DISABLED');
  }
  if (user.staffStatus === 'Suspended') {
    throw new ApiError(403, 'Account is suspended. Contact your administrator.', undefined, undefined, 'ACCOUNT_SUSPENDED');
  }

  const passwordMatches = await comparePassword(password, user.passwordHash);
  if (!passwordMatches) {
    user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
    if (user.failedLoginAttempts >= env.accountLockout.maxAttempts) {
      user.lockUntil = new Date(Date.now() + env.accountLockout.durationMs);
      user.failedLoginAttempts = 0;
    }
    await user.save();
    logger.warn({ userId: String(user._id) }, 'Failed login attempt');
    await auditService.record({
      actor: { id: user._id, role: user.role },
      action: AUTH_ACTIONS.LOGIN_FAILED,
      resourceType: 'auth',
      success: false,
      failureReason: 'Incorrect password',
    });
    throw new ApiError(401, GENERIC_INVALID_CREDENTIALS, undefined, undefined, 'INVALID_CREDENTIALS');
  }

  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.lastLoginAt = new Date();
  await user.save();

  const { accessToken, rawRefreshToken } = await issueTokenPair(user, ip);
  const sanitized = await sanitizeUser(user);

  logger.info({ userId: String(user._id), role: user.role }, 'User logged in');
  await auditService.record({
    actor: { id: user._id, role: user.role },
    action: AUTH_ACTIONS.LOGIN,
    resourceType: 'auth',
  });

  return { accessToken, refreshToken: rawRefreshToken, user: sanitized };
};

export const refresh = async (rawToken, ip) => {
  if (!rawToken) {
    throw new ApiError(401, 'Refresh token required', undefined, undefined, 'REFRESH_TOKEN_REQUIRED');
  }

  const tokenHash = hashRefreshToken(rawToken);
  const stored = await RefreshToken.findOne({ tokenHash });

  if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
    throw new ApiError(401, 'Invalid or expired refresh token', undefined, undefined, 'REFRESH_TOKEN_INVALID');
  }

  const user = await User.findById(stored.userId);
  if (!user || !user.isActive || user.staffStatus === 'Suspended') {
    stored.revokedAt = new Date();
    await stored.save();
    throw new ApiError(401, 'Invalid or expired refresh token', undefined, undefined, 'REFRESH_TOKEN_INVALID');
  }

  // Rotate: revoke the presented token, issue a fresh pair.
  const accessToken = signAccessToken(user);
  const rawRefreshToken = generateRefreshToken();
  const newTokenHash = hashRefreshToken(rawRefreshToken);

  stored.revokedAt = new Date();
  stored.replacedByTokenHash = newTokenHash;
  await stored.save();

  await RefreshToken.create({
    userId: user._id,
    tokenHash: newTokenHash,
    expiresAt: refreshTokenExpiryDate(),
    createdByIp: ip,
  });

  return { accessToken, refreshToken: rawRefreshToken };
};

export const logout = async (rawToken) => {
  if (!rawToken) return;
  const tokenHash = hashRefreshToken(rawToken);
  await RefreshToken.updateOne({ tokenHash, revokedAt: null }, { revokedAt: new Date() });
};

export const revokeAllUserTokens = async (userId) => {
  await RefreshToken.updateMany({ userId, revokedAt: null }, { revokedAt: new Date() });
};

export const getCurrentUser = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(401, 'Invalid authentication token', undefined, undefined, 'INVALID_AUTH_TOKEN');
  }
  return sanitizeUser(user);
};

export const registerPatient = async (payload) => patientService.registerPatientWithAccount(payload);

export const linkPatientAccount = async (payload) => patientService.linkPatientAccount(payload);
