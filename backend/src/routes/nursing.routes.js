import { Router } from 'express';
import * as nursingController from '../controllers/nursing.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { validate } from '../middleware/validate.js';
import {
  admissionIdParamSchema,
  noteIdParamSchema,
  listPageSchema,
  recordVitalsSchema,
  createNoteSchema,
  amendNoteSchema,
} from '../validators/nursing.validator.js';

const router = Router();

router.use(requireAuth);

router.get(
  '/admissions/:admissionId/vitals',
  requirePermission('ipd.view'),
  validate({ ...admissionIdParamSchema, ...listPageSchema }),
  nursingController.listVitals,
);

router.post(
  '/admissions/:admissionId/vitals',
  requirePermission('ipd.vitals.record'),
  validate({ ...admissionIdParamSchema, ...recordVitalsSchema }),
  nursingController.recordVitals,
);

router.get(
  '/admissions/:admissionId/notes',
  requirePermission('ipd.view'),
  validate({ ...admissionIdParamSchema, ...listPageSchema }),
  nursingController.listNotes,
);

router.get(
  '/admissions/:admissionId/notes/:noteId',
  requirePermission('ipd.view'),
  validate(noteIdParamSchema),
  nursingController.getNoteById,
);

router.post(
  '/admissions/:admissionId/notes',
  requirePermission('ipd.notes.create'),
  validate({ ...admissionIdParamSchema, ...createNoteSchema }),
  nursingController.createNote,
);

router.patch(
  '/admissions/:admissionId/notes/:noteId',
  requirePermission('ipd.notes.edit'),
  validate({ ...noteIdParamSchema, ...amendNoteSchema }),
  nursingController.amendNote,
);

export default router;
