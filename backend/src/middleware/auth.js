import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { verifyAccessToken } from '../utils/tokens.js';
import { computeEffectivePermissions } from '../utils/permissions.js';
import { ApiError } from '../utils/ApiError.js';

const extractBearerToken = (req) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return null;
  return token;
};

/**
 * Verifies the access token and re-loads the user's current role/status/
 * overrides from the database on every request (not from the token) — so a
 * permission change or account disable takes effect on the user's very next
 * call instead of waiting for token expiry. Per AUTHORIZATION-MATRIX.md §1.
 */
export const requireAuth = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new ApiError(401, 'Authentication required', undefined, undefined, 'AUTH_REQUIRED');
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (err) {
      if (err instanceof jwt.TokenExpiredError) {
        throw new ApiError(401, 'Session expired, please log in again', undefined, undefined, 'SESSION_EXPIRED');
      }
      throw new ApiError(401, 'Invalid authentication token', undefined, undefined, 'INVALID_AUTH_TOKEN');
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      throw new ApiError(401, 'Invalid authentication token', undefined, undefined, 'INVALID_AUTH_TOKEN');
    }
    if (!user.isActive) {
      throw new ApiError(403, 'Account is disabled. Contact your administrator.', undefined, undefined, 'ACCOUNT_DISABLED');
    }
    if (user.staffStatus === 'Suspended') {
      throw new ApiError(403, 'Account is suspended. Contact your administrator.', undefined, undefined, 'ACCOUNT_SUSPENDED');
    }

    const role = await Role.findOne({ key: user.role });
    const permissions = computeEffectivePermissions(role?.defaultPermissions, user.permissionOverrides);

    req.user = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      designation: user.designation,
      patientId: user.patientId ? String(user.patientId) : undefined,
      permissions,
    };

    next();
  } catch (err) {
    next(err);
  }
};
