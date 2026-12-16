import { Router } from 'express';
import * as consultationController from '../controllers/consultation.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  listConsultationsSchema,
  createConsultationSchema,
  updateConsultationSchema,
  amendConsultationSchema,
  updatePatientReportConfigSchema,
} from '../validators/consultation.validator.js';

const router = Router();

router.use(requireAuth);

router.get(
  '/',
  requirePermission('consultations.view'),
  validate(listConsultationsSchema),
  consultationController.list,
);

router.get(
  '/:id',
  requirePermission('consultations.view'),
  validate(idParamSchema),
  consultationController.getById,
);

router.get(
  '/:id/patient-report',
  validate(idParamSchema),
  consultationController.getPatientReport,
);

router.post(
  '/',
  requirePermission('consultations.create'),
  validate(createConsultationSchema),
  consultationController.create,
);

router.patch(
  '/:id',
  requirePermission('consultations.edit'),
  validate({ ...idParamSchema, ...updateConsultationSchema }),
  consultationController.update,
);

router.patch(
  '/:id/patient-report-config',
  requirePermission('consultations.edit'),
  validate(updatePatientReportConfigSchema),
  consultationController.updatePatientReportConfig,
);

router.patch(
  '/:id/finalize',
  requirePermission('consultations.finalize'),
  validate(idParamSchema),
  consultationController.finalize,
);

router.patch(
  '/:id/amend',
  requirePermission('consultations.finalize'),
  validate({ ...idParamSchema, ...amendConsultationSchema }),
  consultationController.amend,
);

export default router;
