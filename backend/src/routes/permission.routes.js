import { Router } from 'express';
import * as permissionController from '../controllers/permission.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { validate } from '../middleware/validate.js';
import { roleParamSchema, updateRoleDefaultsSchema } from '../validators/permission.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', requirePermission('permissions.view'), permissionController.listCatalog);
router.get('/roles', requirePermission('permissions.view'), permissionController.listRoles);
router.patch(
  '/roles/:role',
  requirePermission('permissions.manage'),
  validate({ ...roleParamSchema, ...updateRoleDefaultsSchema }),
  permissionController.updateRole,
);

export default router;
