import { ApiError } from '../utils/ApiError.js';

/**
 * Requires the authenticated user's role to be one of the listed roles.
 * Prefer requirePermission for feature access; this exists for the rare
 * case a route is inherently role-shaped rather than permission-shaped.
 */
export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required'));
  }

  if (!roles.includes(req.user.role)) {
    return next(new ApiError(403, 'You do not have permission to perform this action'));
  }

  next();
};
