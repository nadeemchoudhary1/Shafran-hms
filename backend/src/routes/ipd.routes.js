import { Router } from 'express';
import * as ipdController from '../controllers/ipd.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  listWardsSchema,
  createWardSchema,
  updateWardSchema,
  listRoomsSchema,
  createRoomSchema,
  updateRoomSchema,
  listBedsSchema,
  createBedSchema,
  updateBedSchema,
  listAdmissionsSchema,
  createAdmissionSchema,
  updateAdmissionSchema,
  updateAdmissionStatusSchema,
  assignBedSchema,
  releaseBedSchema,
  transferSchema,
  dischargeSchema,
} from '../validators/ipd.validator.js';

const router = Router();

router.use(requireAuth);

// --- Ward/Room/Bed catalog ---------------------------------------------

router.get('/wards', requirePermission('ipd.view'), validate(listWardsSchema), ipdController.listWards);
router.get('/wards/:id', requirePermission('ipd.view'), validate(idParamSchema), ipdController.getWardById);
router.post('/wards', requirePermission('ipd.manage'), validate(createWardSchema), ipdController.createWard);
router.patch(
  '/wards/:id',
  requirePermission('ipd.manage'),
  validate({ ...idParamSchema, ...updateWardSchema }),
  ipdController.updateWard,
);

router.get('/rooms', requirePermission('ipd.view'), validate(listRoomsSchema), ipdController.listRooms);
router.get('/rooms/:id', requirePermission('ipd.view'), validate(idParamSchema), ipdController.getRoomById);
router.post('/rooms', requirePermission('ipd.manage'), validate(createRoomSchema), ipdController.createRoom);
router.patch(
  '/rooms/:id',
  requirePermission('ipd.manage'),
  validate({ ...idParamSchema, ...updateRoomSchema }),
  ipdController.updateRoom,
);

router.get('/beds', requirePermission('ipd.view'), validate(listBedsSchema), ipdController.listBeds);
router.get('/beds/:id', requirePermission('ipd.view'), validate(idParamSchema), ipdController.getBedById);
router.post('/beds', requirePermission('ipd.manage'), validate(createBedSchema), ipdController.createBed);
router.patch(
  '/beds/:id',
  requirePermission('ipd.manage'),
  validate({ ...idParamSchema, ...updateBedSchema }),
  ipdController.updateBed,
);

// --- Admissions -----------------------------------------------------------

router.get(
  '/admissions',
  requirePermission('ipd.view'),
  validate(listAdmissionsSchema),
  ipdController.listAdmissions,
);

router.get(
  '/admissions/:id',
  requirePermission('ipd.view'),
  validate(idParamSchema),
  ipdController.getAdmissionById,
);

router.post(
  '/admissions',
  requirePermission('ipd.admit'),
  validate(createAdmissionSchema),
  ipdController.createAdmission,
);

router.patch(
  '/admissions/:id',
  requirePermission('ipd.admit'),
  validate({ ...idParamSchema, ...updateAdmissionSchema }),
  ipdController.updateAdmission,
);

router.patch(
  '/admissions/:id/status',
  requirePermission('ipd.admit'),
  validate({ ...idParamSchema, ...updateAdmissionStatusSchema }),
  ipdController.updateAdmissionStatus,
);

router.get(
  '/admissions/:id/bed-assignments',
  requirePermission('ipd.view'),
  validate(idParamSchema),
  ipdController.listBedAssignments,
);

router.post(
  '/admissions/:id/bed-assignment',
  requirePermission('ipd.admit'),
  validate({ ...idParamSchema, ...assignBedSchema }),
  ipdController.assignBed,
);

router.patch(
  '/admissions/:id/bed-assignment',
  requirePermission('ipd.admit'),
  validate({ ...idParamSchema, ...releaseBedSchema }),
  ipdController.releaseBed,
);

router.post(
  '/admissions/:id/transfer',
  requirePermission('ipd.transfer'),
  validate({ ...idParamSchema, ...transferSchema }),
  ipdController.transferAdmission,
);

router.post(
  '/admissions/:id/discharge',
  requirePermission('ipd.discharge'),
  validate({ ...idParamSchema, ...dischargeSchema }),
  ipdController.dischargeAdmission,
);

export default router;
