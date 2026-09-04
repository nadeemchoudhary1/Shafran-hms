import { z } from 'zod';
import { ROLE_KEYS, PERMISSION_KEY_SET } from '../config/permissionCatalog.js';

const permissionKey = z.string().refine((key) => PERMISSION_KEY_SET.has(key), {
  message: 'Unknown permission key',
});

export const roleParamSchema = {
  params: z.object({ role: z.enum(ROLE_KEYS) }),
};

export const updateRoleDefaultsSchema = {
  body: z.object({ defaultPermissions: z.array(permissionKey) }),
};
