import { Router } from 'express';
import * as notificationController from '../controllers/notification.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema, listNotificationsSchema } from '../validators/notification.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', requirePermission('notifications.view'), validate(listNotificationsSchema), notificationController.listMyNotifications);
router.get('/unread-count', requirePermission('notifications.view'), notificationController.getUnreadCount);
router.patch('/read-all', requirePermission('notifications.view'), notificationController.markAllAsRead);
router.patch('/:id/read', requirePermission('notifications.view'), validate(idParamSchema), notificationController.markAsRead);

export default router;
