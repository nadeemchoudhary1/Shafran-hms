import { Router } from 'express';
import * as visitController from '../controllers/visit.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema, listVisitsSchema } from '../validators/visit.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', requirePermission('visits.view'), validate(listVisitsSchema), visitController.list);
router.get('/:id', requirePermission('visits.view'), validate(idParamSchema), visitController.getById);

export default router;
