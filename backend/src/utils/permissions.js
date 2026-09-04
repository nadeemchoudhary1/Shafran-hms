import { isProtectedPermissionKey } from '../config/permissionCatalog.js';

/**
 * effectivePermissions(user) = defaultPermissions(user.role)
 *                               ∪ user.permissionOverrides.add
 *                               − user.permissionOverrides.remove
 * Per docs/backend/AUTHORIZATION-MATRIX.md §1.
 */
export const computeEffectivePermissions = (roleDefaultPermissions = [], overrides = {}) => {
  const set = new Set(roleDefaultPermissions);
  for (const key of overrides.add || []) set.add(key);
  for (const key of overrides.remove || []) set.delete(key);
  return Array.from(set).sort();
};

export { isProtectedPermissionKey };
