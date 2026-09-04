import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { loginRateLimiter, registrationRateLimiter } from '../middleware/authRateLimiter.js';
import { validate } from '../middleware/validate.js';
import { loginSchema } from '../validators/auth.validator.js';
import { registerPatientSchema, linkPatientAccountSchema } from '../validators/patient.validator.js';

const router = Router();

router.post('/login', loginRateLimiter, validate(loginSchema), authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', requireAuth, authController.logout);
router.get('/me', requireAuth, authController.me);

router.post(
  '/register-patient',
  registrationRateLimiter,
  validate(registerPatientSchema),
  authController.registerPatient,
);
router.post(
  '/register-patient/link',
  registrationRateLimiter,
  validate(linkPatientAccountSchema),
  authController.linkPatientAccount,
);

export default router;
