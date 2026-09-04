import { Permission } from '../models/Permission.js';
import { Role } from '../models/Role.js';
import { ApiError } from '../utils/ApiError.js';
import { ADMIN_PROTECTED_PERMISSIONS, PERMISSION_KEY_SET } from '../config/permissionCatalog.js';
import { auditLog } from '../utils/auditLog.js';

export const listPermissionCatalog = async () => Permission.find().sort({ resource: 1, action: 1 });

export const listRoleDefaults = async () => Role.find().sort({ key: 1 });

export const updateRoleDefaults = async (roleKey, permissionKeys, actor) => {
  const role = await Role.findOne({ key: roleKey });
  if (!role) {
    throw new ApiError(404, 'Role not found');
  }

  const invalid = permissionKeys.filter((key) => !PERMISSION_KEY_SET.has(key));
  if (invalid.length > 0) {
    throw new ApiError(400, `Unknown permission key(s): ${invalid.join(', ')}`);
  }

  const nextSet = new Set(permissionKeys);
  if (role.protected) {
    for (const key of ADMIN_PROTECTED_PERMISSIONS) nextSet.add(key);
  }

  role.defaultPermissions = Array.from(nextSet);
  await role.save();

  auditLog('CHANGE_ROLE_DEFAULT_PERMISSIONS', {  actorId: actor.id, role: roleKey  });

  return role;
};
