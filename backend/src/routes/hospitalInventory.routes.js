import { Router } from 'express';
import * as controller from '../controllers/hospitalInventory.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  listItemsSchema,
  createItemSchema,
  updateItemSchema,
  stockQuantitySchema,
  adjustSchema,
  assignSchema,
  transferSchema,
  returnSchema,
  damageSchema,
  maintenanceSchema,
  maintenanceReturnSchema,
  retireSchema,
  listTransactionsSchema,
} from '../validators/hospitalInventory.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/summary', requirePermission('hospital_inventory.view'), controller.getSummary);

router.get('/transactions', requirePermission('hospital_inventory.view'), validate(listTransactionsSchema), controller.listTransactions);

router.get('/items', requirePermission('hospital_inventory.view'), validate(listItemsSchema), controller.listItems);
router.get('/items/:id', requirePermission('hospital_inventory.view'), validate(idParamSchema), controller.getItemById);
router.post('/items', requirePermission('hospital_inventory.create'), validate(createItemSchema), controller.createItem);
router.patch(
  '/items/:id',
  requirePermission('hospital_inventory.edit'),
  validate({ ...idParamSchema, ...updateItemSchema }),
  controller.updateItem,
);

router.post(
  '/items/:id/stock-in',
  requirePermission('hospital_inventory.movement'),
  validate({ ...idParamSchema, ...stockQuantitySchema }),
  controller.stockIn,
);
router.post(
  '/items/:id/stock-out',
  requirePermission('hospital_inventory.movement'),
  validate({ ...idParamSchema, ...stockQuantitySchema }),
  controller.stockOut,
);
router.post(
  '/items/:id/assign',
  requirePermission('hospital_inventory.movement'),
  validate({ ...idParamSchema, ...assignSchema }),
  controller.assignItem,
);
router.post(
  '/items/:id/transfer',
  requirePermission('hospital_inventory.movement'),
  validate({ ...idParamSchema, ...transferSchema }),
  controller.transferItem,
);
router.post(
  '/items/:id/return',
  requirePermission('hospital_inventory.movement'),
  validate({ ...idParamSchema, ...returnSchema }),
  controller.returnItem,
);

router.post(
  '/items/:id/damage',
  requirePermission('hospital_inventory.manage'),
  validate({ ...idParamSchema, ...damageSchema }),
  controller.markDamaged,
);
router.post(
  '/items/:id/maintenance',
  requirePermission('hospital_inventory.manage'),
  validate({ ...idParamSchema, ...maintenanceSchema }),
  controller.sendForMaintenance,
);
router.post(
  '/items/:id/maintenance-return',
  requirePermission('hospital_inventory.manage'),
  validate({ ...idParamSchema, ...maintenanceReturnSchema }),
  controller.returnFromMaintenance,
);
router.post(
  '/items/:id/retire',
  requirePermission('hospital_inventory.manage'),
  validate({ ...idParamSchema, ...retireSchema }),
  controller.retireItem,
);

router.post(
  '/items/:id/adjust',
  requirePermission('hospital_inventory.adjust'),
  validate({ ...idParamSchema, ...adjustSchema }),
  controller.adjustQuantity,
);

export default router;
