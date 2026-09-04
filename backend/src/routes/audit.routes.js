import { Router } from 'express';
import * as auditController from '../controllers/audit.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema, listAuditLogsSchema } from '../validators/audit.validator.js';

const router = Router();

router.use(requireAuth);

// audit.view is admin-only by default in permissionCatalog.js, matching
// §7's "Admin-only by default" — no new permission was introduced for
// this step, the catalog already anticipated it (Step 2).
router.get('/', requirePermission('audit.view'), validate(listAuditLogsSchema), auditController.list);
router.get('/summary', requirePermission('audit.view'), auditController.summary);
router.get('/:id', requirePermission('audit.view'), validate(idParamSchema), auditController.getById);

export default router;
