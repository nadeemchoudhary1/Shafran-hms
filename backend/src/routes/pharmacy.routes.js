import { Router } from 'express';
import * as pharmacyController from '../controllers/pharmacy.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  listMedicinesSchema,
  createMedicineSchema,
  updateMedicineSchema,
  listBatchesSchema,
  createBatchSchema,
  updateBatchSchema,
  adjustStockSchema,
  listTransactionsSchema,
  listPrescriptionsSchema,
  createPrescriptionSchema,
  updatePrescriptionSchema,
  listIssuesSchema,
  createIssueSchema,
  returnIssueSchema,
} from '../validators/pharmacy.validator.js';

const router = Router();

router.use(requireAuth);

// --- Medicines ----------------------------------------------------------

router.get('/medicines', requirePermission('pharmacy.inventory.view'), validate(listMedicinesSchema), pharmacyController.listMedicines);
router.get('/medicines/:id', requirePermission('pharmacy.inventory.view'), validate(idParamSchema), pharmacyController.getMedicineById);
router.post('/medicines', requirePermission('pharmacy.inventory.add'), validate(createMedicineSchema), pharmacyController.createMedicine);
router.patch(
  '/medicines/:id',
  requirePermission('pharmacy.inventory.edit'),
  validate({ ...idParamSchema, ...updateMedicineSchema }),
  pharmacyController.updateMedicine,
);

// --- Batches --------------------------------------------------------------

router.get('/batches', requirePermission('pharmacy.inventory.view'), validate(listBatchesSchema), pharmacyController.listBatches);
router.get('/batches/:id', requirePermission('pharmacy.inventory.view'), validate(idParamSchema), pharmacyController.getBatchById);
router.post('/batches', requirePermission('pharmacy.inventory.add'), validate(createBatchSchema), pharmacyController.addStock);
router.patch(
  '/batches/:id',
  requirePermission('pharmacy.inventory.edit'),
  validate({ ...idParamSchema, ...updateBatchSchema }),
  pharmacyController.updateBatch,
);

// --- Inventory (docs-named aliases) + stock-in + adjustment + transactions -

router.get('/inventory', requirePermission('pharmacy.inventory.view'), validate(listBatchesSchema), pharmacyController.listBatches);
router.get(
  '/inventory/transactions',
  requirePermission('pharmacy.inventory.view'),
  validate(listTransactionsSchema),
  pharmacyController.listTransactions,
);
router.patch(
  '/inventory/adjust',
  requirePermission('pharmacy.inventory.adjust'),
  validate({ body: adjustStockSchema.body }),
  pharmacyController.adjustStock,
);

router.post('/stock/in', requirePermission('pharmacy.inventory.add'), validate(createBatchSchema), pharmacyController.addStock);

// --- Prescriptions --------------------------------------------------------

router.get(
  '/prescriptions',
  requirePermission('pharmacy.prescriptions.view'),
  validate(listPrescriptionsSchema),
  pharmacyController.listPrescriptions,
);
router.get(
  '/prescriptions/:id',
  requirePermission('pharmacy.prescriptions.view'),
  validate(idParamSchema),
  pharmacyController.getPrescriptionById,
);
router.post(
  '/prescriptions',
  requirePermission('pharmacy.prescriptions.create'),
  validate(createPrescriptionSchema),
  pharmacyController.createPrescription,
);
router.patch(
  '/prescriptions/:id',
  requirePermission('pharmacy.prescriptions.edit'),
  validate({ ...idParamSchema, ...updatePrescriptionSchema }),
  pharmacyController.updatePrescription,
);
router.patch(
  '/prescriptions/:id/finalize',
  requirePermission('pharmacy.prescriptions.finalize'),
  validate(idParamSchema),
  pharmacyController.finalizePrescription,
);

// --- Medicine issues --------------------------------------------------------

router.get('/issues', requirePermission('pharmacy.prescriptions.view'), validate(listIssuesSchema), pharmacyController.listIssues);
router.get('/issues/:id', requirePermission('pharmacy.prescriptions.view'), validate(idParamSchema), pharmacyController.getIssueById);
router.post('/issues', requirePermission('pharmacy.prescriptions.issue'), validate(createIssueSchema), pharmacyController.createIssue);
router.post(
  '/issues/return',
  requirePermission('pharmacy.issue.return'),
  validate({ body: returnIssueSchema.body }),
  pharmacyController.returnMedicine,
);

export default router;
