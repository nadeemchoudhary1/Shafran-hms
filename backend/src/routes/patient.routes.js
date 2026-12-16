import { Router } from 'express';
import * as patientController from '../controllers/patient.controller.js';
import * as consultationController from '../controllers/consultation.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  listPatientsSchema,
  searchPatientsSchema,
  createPatientSchema,
  updatePatientSchema,
} from '../validators/patient.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', requirePermission('patients.view'), validate(listPatientsSchema), patientController.list);

router.get(
  '/search',
  requirePermission('patients.view'),
  validate(searchPatientsSchema),
  patientController.search,
);

router.get(
  '/consultations/:id/report',
  validate(idParamSchema),
  consultationController.getPatientReport,
);

router.get('/:id', requirePermission('patients.view'), validate(idParamSchema), patientController.getById);

router.post('/', requirePermission('patients.create'), validate(createPatientSchema), patientController.create);

router.patch(
  '/:id',
  requirePermission('patients.edit'),
  validate({ ...idParamSchema, ...updatePatientSchema }),
  patientController.update,
);

router.get(
  '/:id/visits',
  requirePermission('visits.view'),
  validate(idParamSchema),
  patientController.getVisits,
);

router.get(
  '/:id/clinical-history',
  requirePermission('consultations.view'),
  validate(idParamSchema),
  patientController.getClinicalHistory,
);

export default router;
