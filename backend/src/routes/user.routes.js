import { Router } from 'express';
import * as userController from '../controllers/user.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { sensitiveAdminActionLimiter } from '../middleware/authRateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  listUsersSchema,
  createUserSchema,
  updateUserSchema,
  updateStatusSchema,
  updateRoleSchema,
  updatePermissionsSchema,
} from '../validators/user.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', requirePermission('users.view'), validate(listUsersSchema), userController.list);

router.get('/:id', requirePermission('users.view'), validate(idParamSchema), userController.getById);

router.post('/', requirePermission('users.create'), validate(createUserSchema), userController.create);

router.patch(
  '/:id',
  requirePermission('users.edit'),
  validate({ ...idParamSchema, ...updateUserSchema }),
  userController.update,
);

router.patch(
  '/:id/status',
  sensitiveAdminActionLimiter,
  requirePermission('users.disable'),
  validate({ ...idParamSchema, ...updateStatusSchema }),
  userController.updateStatus,
);

router.patch(
  '/:id/role',
  sensitiveAdminActionLimiter,
  requirePermission('users.edit', 'permissions.manage'),
  validate({ ...idParamSchema, ...updateRoleSchema }),
  userController.updateRole,
);

router.patch(
  '/:id/permissions',
  sensitiveAdminActionLimiter,
  requirePermission('permissions.manage'),
  validate({ ...idParamSchema, ...updatePermissionsSchema }),
  userController.updatePermissions,
);

router.post(
  '/:id/permissions/reset',
  sensitiveAdminActionLimiter,
  requirePermission('permissions.manage'),
  validate(idParamSchema),
  userController.resetPermissions,
);

router.post(
  '/:id/reset-credentials',
  sensitiveAdminActionLimiter,
  requirePermission('users.edit'),
  validate(idParamSchema),
  userController.resetCredentials,
);

export default router;
