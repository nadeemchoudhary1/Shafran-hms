import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (expected YYYY-MM-DD)');

const queryBoolean = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true')
  .optional();

export const idParamSchema = {
  params: z.object({ id: objectId }),
};

export const listAuditLogsSchema = {
  query: z.object({
    action: z.string().trim().max(100).optional(),
    q: z.string().trim().max(100).optional(),
    actorUserId: objectId.optional(),
    targetUserId: objectId.optional(),
    resourceType: z.string().trim().max(100).optional(),
    resourceId: objectId.optional(),
    patientId: objectId.optional(),
    success: queryBoolean,
    dateFrom: dateStr.optional(),
    dateTo: dateStr.optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};
