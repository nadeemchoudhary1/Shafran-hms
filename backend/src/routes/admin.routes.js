import { Router } from 'express';
import * as adminController from '../controllers/admin.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';

const router = Router();

router.use(requireAuth);

// Combines operational user stats with recent audit events — gated on
// audit.view (admin-only by default) since the security-event feed is
// the more sensitive half of this payload.
router.get('/dashboard', requirePermission('audit.view'), adminController.getDashboard);

export default router;
