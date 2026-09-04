import { Router } from 'express';
import * as labController from '../controllers/lab.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  listOrdersSchema,
  createOrderSchema,
  updateOrderSchema,
  updateStatusSchema,
  collectSampleSchema,
  enterResultsSchema,
  verifyOrderSchema,
  correctOrderSchema,
  testCatalogIdParamSchema,
  listTestCatalogSchema,
  createTestCatalogSchema,
  updateTestCatalogSchema,
} from '../validators/lab.validator.js';

const router = Router();

router.use(requireAuth);

// --- Lab orders -------------------------------------------------------

router.get('/orders', requirePermission('lab.view'), validate(listOrdersSchema), labController.listOrders);

router.get(
  '/orders/:id',
  requirePermission('lab.view'),
  validate(idParamSchema),
  labController.getOrderById,
);

router.post(
  '/orders',
  requirePermission('lab.create'),
  validate(createOrderSchema),
  labController.createOrder,
);

router.patch(
  '/orders/:id',
  requirePermission('lab.edit'),
  validate({ ...idParamSchema, ...updateOrderSchema }),
  labController.updateOrder,
);

router.patch(
  '/orders/:id/status',
  requirePermission('lab.edit'),
  validate({ ...idParamSchema, ...updateStatusSchema }),
  labController.updateOrderStatus,
);

router.patch(
  '/orders/:id/sample',
  requirePermission('lab.edit'),
  validate({ ...idParamSchema, ...collectSampleSchema }),
  labController.collectSample,
);

router.patch(
  '/orders/:id/results',
  requirePermission('lab.edit'),
  validate({ ...idParamSchema, ...enterResultsSchema }),
  labController.enterResults,
);

router.patch(
  '/orders/:id/verify',
  requirePermission('lab.verify'),
  validate({ ...idParamSchema, ...verifyOrderSchema }),
  labController.verifyOrder,
);

router.patch(
  '/orders/:id/review',
  requirePermission('lab.view'),
  validate(idParamSchema),
  labController.reviewOrder,
);

router.patch(
  '/orders/:id/correct',
  requirePermission('lab.verify'),
  validate({ ...idParamSchema, ...correctOrderSchema }),
  labController.correctOrder,
);

// --- Reports ------------------------------------------------------------

router.get(
  '/reports/:id',
  requirePermission('lab.view'),
  validate(idParamSchema),
  labController.getReportById,
);

// --- Test catalog ---------------------------------------------------------

router.get('/tests', requirePermission('lab.view'), validate(listTestCatalogSchema), labController.listTests);

router.get(
  '/tests/:id',
  requirePermission('lab.view'),
  validate(testCatalogIdParamSchema),
  labController.getTestById,
);

router.post(
  '/tests',
  requirePermission('lab.manage'),
  validate(createTestCatalogSchema),
  labController.createTest,
);

router.patch(
  '/tests/:id',
  requirePermission('lab.manage'),
  validate({ ...testCatalogIdParamSchema, ...updateTestCatalogSchema }),
  labController.updateTest,
);

export default router;
