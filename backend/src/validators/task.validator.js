import { z } from 'zod';
import { TASK_STATUSES, TASK_PRIORITIES, TASK_TYPES, RELATED_ENTITY_TYPES } from '../config/taskStatus.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (expected YYYY-MM-DD)');

// z.coerce.boolean() is a footgun for query strings — see
// notification.validator.js for why this explicit mapping is used
// instead.
const queryBoolean = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true')
  .optional();

export const idParamSchema = {
  params: z.object({ id: objectId }),
};

export const listTasksSchema = {
  query: z.object({
    assignedTo: objectId.optional(),
    department: z.string().trim().max(120).optional(),
    status: z.enum(TASK_STATUSES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    taskType: z.enum(TASK_TYPES).optional(),
    unassigned: queryBoolean,
    overdue: queryBoolean,
    dateFrom: dateStr.optional(),
    dateTo: dateStr.optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const listMyTasksSchema = {
  query: z.object({
    status: z.enum(TASK_STATUSES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    overdue: queryBoolean,
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const createTaskSchema = {
  body: z.object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).optional(),
    taskType: z.enum(TASK_TYPES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    assignedTo: objectId.optional(),
    department: z.string().trim().max(120).optional(),
    dueAt: z.coerce.date().optional(),
    relatedEntityType: z.enum(RELATED_ENTITY_TYPES).optional(),
    relatedEntityId: objectId.optional(),
    patientId: objectId.optional(),
    visitId: objectId.optional(),
    appointmentId: objectId.optional(),
  }),
};

export const updateTaskSchema = {
  body: z
    .object({
      title: z.string().trim().min(1).max(200).optional(),
      description: z.string().trim().max(2000).optional(),
      taskType: z.enum(TASK_TYPES).optional(),
      priority: z.enum(TASK_PRIORITIES).optional(),
      department: z.string().trim().max(120).optional(),
      dueAt: z.coerce.date().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};

export const assignTaskSchema = {
  body: z.object({ assignedTo: objectId }),
};

export const completeTaskSchema = {
  body: z.object({ completionNote: z.string().trim().max(1000).optional() }).optional().default({}),
};

export const cancelTaskSchema = {
  body: z.object({ cancellationReason: z.string().trim().min(1).max(500) }),
};

export const addCommentSchema = {
  body: z.object({ comment: z.string().trim().min(1).max(1000) }),
};
