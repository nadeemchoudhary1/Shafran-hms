import { ApiError } from '../utils/ApiError.js';

/**
 * Requires the authenticated user to hold every listed permission key.
 * Must run after requireAuth. Default-deny: a route with no
 * requirePermission call is a bug, not an intentionally open route.
 */
export const requirePermission = (...permissionKeys) => (req, res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required', undefined, undefined, 'AUTH_REQUIRED'));
  }

  const missing = permissionKeys.filter((key) => !req.user.permissions.includes(key));
  if (missing.length > 0) {
    return next(new ApiError(403, 'You do not have permission to perform this action', undefined, undefined, 'PERMISSION_DENIED'));
  }

  next();
};
