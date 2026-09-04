import { Router } from 'express';
import * as radiologyController from '../controllers/radiology.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { validate } from '../middleware/validate.js';
import { uploadRadiologyFileMiddleware } from '../middleware/uploadRadiologyFile.js';
import { uploadRateLimiter } from '../middleware/authRateLimiter.js';
import {
  idParamSchema,
  fileIdParamSchema,
  listRequestsSchema,
  createRequestSchema,
  updateRequestSchema,
  updateStatusSchema,
  scheduleSchema,
  completeImagingSchema,
  enterReportSchema,
  verifyReportSchema,
  correctReportSchema,
  studyIdParamSchema,
  listStudiesSchema,
  createStudySchema,
  updateStudySchema,
} from '../validators/radiology.validator.js';

const router = Router();

router.use(requireAuth);

// --- Radiology requests ------------------------------------------------

router.get(
  '/requests',
  requirePermission('radiology.view'),
  validate(listRequestsSchema),
  radiologyController.listRequests,
);

router.get(
  '/requests/:id',
  requirePermission('radiology.view'),
  validate(idParamSchema),
  radiologyController.getRequestById,
);

router.post(
  '/requests',
  requirePermission('radiology.create'),
  validate(createRequestSchema),
  radiologyController.createRequest,
);

router.patch(
  '/requests/:id',
  requirePermission('radiology.edit'),
  validate({ ...idParamSchema, ...updateRequestSchema }),
  radiologyController.updateRequest,
);

router.patch(
  '/requests/:id/status',
  requirePermission('radiology.edit'),
  validate({ ...idParamSchema, ...updateStatusSchema }),
  radiologyController.updateRequestStatus,
);

router.patch(
  '/requests/:id/schedule',
  requirePermission('radiology.edit'),
  validate({ ...idParamSchema, ...scheduleSchema }),
  radiologyController.scheduleRequest,
);

router.patch(
  '/requests/:id/complete-imaging',
  requirePermission('radiology.edit'),
  validate({ ...idParamSchema, ...completeImagingSchema }),
  radiologyController.completeImaging,
);

router.patch(
  '/requests/:id/report',
  requirePermission('radiology.edit'),
  validate({ ...idParamSchema, ...enterReportSchema }),
  radiologyController.enterReport,
);

router.patch(
  '/requests/:id/verify',
  requirePermission('radiology.verify'),
  validate({ ...idParamSchema, ...verifyReportSchema }),
  radiologyController.verifyReport,
);

router.patch(
  '/requests/:id/review',
  requirePermission('radiology.view'),
  validate(idParamSchema),
  radiologyController.reviewRequest,
);

router.patch(
  '/requests/:id/correct',
  requirePermission('radiology.verify'),
  validate({ ...idParamSchema, ...correctReportSchema }),
  radiologyController.correctReport,
);

router.post(
  '/requests/:id/files',
  uploadRateLimiter,
  requirePermission('radiology.upload'),
  validate(idParamSchema),
  uploadRadiologyFileMiddleware,
  radiologyController.uploadFile,
);

// --- Files ---------------------------------------------------------------

router.get(
  '/files/:fileId',
  requirePermission('radiology.view'),
  validate(fileIdParamSchema),
  radiologyController.getFileUrl,
);

// --- Study catalog ---------------------------------------------------------

router.get(
  '/studies',
  requirePermission('radiology.view'),
  validate(listStudiesSchema),
  radiologyController.listStudies,
);

router.get(
  '/studies/:id',
  requirePermission('radiology.view'),
  validate(studyIdParamSchema),
  radiologyController.getStudyById,
);

router.post(
  '/studies',
  requirePermission('radiology.manage'),
  validate(createStudySchema),
  radiologyController.createStudy,
);

router.patch(
  '/studies/:id',
  requirePermission('radiology.manage'),
  validate({ ...studyIdParamSchema, ...updateStudySchema }),
  radiologyController.updateStudy,
);

export default router;
