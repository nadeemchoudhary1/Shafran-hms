import { Router } from 'express';
import * as billingController from '../controllers/billing.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  listServicesSchema,
  createServiceSchema,
  updateServiceSchema,
  listBillsSchema,
  createBillSchema,
  updateBillSchema,
  cancelBillSchema,
  addItemSchema,
  chargeFromSourceSchema,
  listPaymentsSchema,
  recordPaymentSchema,
  refundPaymentSchema,
} from '../validators/billing.validator.js';

const router = Router();

router.use(requireAuth);

// --- Service catalog --------------------------------------------------

router.get('/services', requirePermission('billing.view'), validate(listServicesSchema), billingController.listServices);
router.get('/services/:id', requirePermission('billing.view'), validate(idParamSchema), billingController.getServiceById);
router.post('/services', requirePermission('billing.manage'), validate(createServiceSchema), billingController.createService);
router.patch(
  '/services/:id',
  requirePermission('billing.manage'),
  validate({ ...idParamSchema, ...updateServiceSchema }),
  billingController.updateService,
);

// --- Bills ------------------------------------------------------------

router.get('/bills', requirePermission('billing.view'), validate(listBillsSchema), billingController.listBills);
router.get('/bills/:id', requirePermission('billing.view'), validate(idParamSchema), billingController.getBillById);
router.post('/bills/:id/print', requirePermission('billing.view'), validate(idParamSchema), billingController.logPrintBill);
router.post('/bills', requirePermission('billing.create'), validate(createBillSchema), billingController.createBill);

router.patch(
  '/bills/:id',
  // Draft edits use billing.create; issued-bill corrections use
  // billing.update — both permissions are accepted here and the service
  // layer enforces which fields each is actually allowed to touch based
  // on the bill's current status.
  requirePermission('billing.create'),
  validate({ ...idParamSchema, ...updateBillSchema }),
  billingController.updateBill,
);

router.patch('/bills/:id/issue', requirePermission('billing.issue'), validate(idParamSchema), billingController.issueBill);

router.patch(
  '/bills/:id/cancel',
  requirePermission('billing.cancel'),
  validate({ ...idParamSchema, ...cancelBillSchema }),
  billingController.cancelBill,
);

router.post(
  '/bills/:id/items',
  requirePermission('billing.create'),
  validate({ ...idParamSchema, ...addItemSchema }),
  billingController.addItem,
);

router.post(
  '/bills/:id/items/from-lab',
  requirePermission('billing.create'),
  validate({ ...idParamSchema, ...chargeFromSourceSchema }),
  billingController.chargeFromLab,
);

router.post(
  '/bills/:id/items/from-radiology',
  requirePermission('billing.create'),
  validate({ ...idParamSchema, ...chargeFromSourceSchema }),
  billingController.chargeFromRadiology,
);

router.post(
  '/bills/:id/items/from-pharmacy',
  requirePermission('billing.create'),
  validate({ ...idParamSchema, ...chargeFromSourceSchema }),
  billingController.chargeFromPharmacy,
);

// --- Payments -----------------------------------------------------------

router.get('/payments', requirePermission('billing.view'), validate(listPaymentsSchema), billingController.listPayments);
router.get('/payments/:id', requirePermission('billing.view'), validate(idParamSchema), billingController.getPaymentById);

router.post(
  '/bills/:id/payments',
  requirePermission('billing.payment'),
  validate({ ...idParamSchema, ...recordPaymentSchema }),
  billingController.recordPayment,
);

router.post(
  '/payments/:id/refund',
  requirePermission('billing.refund'),
  validate({ ...idParamSchema, ...refundPaymentSchema }),
  billingController.refundPayment,
);

export default router;
