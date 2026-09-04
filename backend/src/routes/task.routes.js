import { Router } from 'express';
import * as taskController from '../controllers/task.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  listTasksSchema,
  listMyTasksSchema,
  createTaskSchema,
  updateTaskSchema,
  assignTaskSchema,
  completeTaskSchema,
  cancelTaskSchema,
  addCommentSchema,
} from '../validators/task.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/my-tasks', requirePermission('tasks.view'), validate(listMyTasksSchema), taskController.listMyTasks);
router.get('/my-summary', requirePermission('tasks.view'), taskController.getMySummary);
router.get('/summary', requirePermission('tasks.assign'), taskController.getTaskSummary);
router.post('/run-due-check', requirePermission('tasks.assign'), taskController.runDueCheck);

router.get('/', requirePermission('tasks.view'), validate(listTasksSchema), taskController.listTasks);
router.get('/:id', requirePermission('tasks.view'), validate(idParamSchema), taskController.getTaskById);
router.post('/', requirePermission('tasks.create'), validate(createTaskSchema), taskController.createTask);

router.patch(
  '/:id',
  requirePermission('tasks.edit'),
  validate({ ...idParamSchema, ...updateTaskSchema }),
  taskController.updateTask,
);

router.patch(
  '/:id/assign',
  requirePermission('tasks.assign'),
  validate({ ...idParamSchema, ...assignTaskSchema }),
  taskController.assignTask,
);

router.patch('/:id/start', requirePermission('tasks.updateStatus'), validate(idParamSchema), taskController.startTask);

router.patch(
  '/:id/complete',
  requirePermission('tasks.updateStatus'),
  validate({ ...idParamSchema, ...completeTaskSchema }),
  taskController.completeTask,
);

router.patch(
  '/:id/cancel',
  requirePermission('tasks.assign'),
  validate({ ...idParamSchema, ...cancelTaskSchema }),
  taskController.cancelTask,
);

router.post(
  '/:id/comments',
  requirePermission('tasks.comment'),
  validate({ ...idParamSchema, ...addCommentSchema }),
  taskController.addComment,
);

export default router;
