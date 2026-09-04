import { Router } from 'express';
import * as appointmentController from '../controllers/appointment.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  listAppointmentsSchema,
  createAppointmentSchema,
  rescheduleAppointmentSchema,
  updateStatusSchema,
} from '../validators/appointment.validator.js';

const router = Router();

router.use(requireAuth);

// Must be registered before '/:id' — otherwise Express would try to
// match "doctors" as an :id param. A minimal staff-directory read (id/
// name/department only, never used to browse the full user-management
// surface) so appointment-booking UIs can populate a doctor picker
// without needing `users.view` (which receptionist/patient don't hold).
// See backend/README.md "Deviations".
router.get(
  '/doctors',
  requirePermission('appointments.view'),
  appointmentController.listDoctors,
);

router.get(
  '/',
  requirePermission('appointments.view'),
  validate(listAppointmentsSchema),
  appointmentController.list,
);

router.get(
  '/:id',
  requirePermission('appointments.view'),
  validate(idParamSchema),
  appointmentController.getById,
);

router.post(
  '/',
  requirePermission('appointments.create'),
  validate(createAppointmentSchema),
  appointmentController.create,
);

router.patch(
  '/:id',
  requirePermission('appointments.edit'),
  validate({ ...idParamSchema, ...rescheduleAppointmentSchema }),
  appointmentController.reschedule,
);

// No route-level requirePermission here — Cancelled needs
// `appointments.cancel` while every other transition needs
// `appointments.edit`, and only the service knows which one applies once
// it has parsed the requested status. See appointmentService.js.
router.patch(
  '/:id/status',
  validate({ ...idParamSchema, ...updateStatusSchema }),
  appointmentController.updateStatus,
);

export default router;
