import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (expected YYYY-MM-DD)');

export const idParamSchema = {
  params: z.object({ id: objectId }),
};

export const listVisitsSchema = {
  query: z.object({
    patientId: objectId.optional(),
    doctorId: objectId.optional(),
    department: z.string().trim().max(120).optional(),
    date: dateStr.optional(),
    type: z.enum(['OPD', 'IPD']).optional(),
    status: z.enum(['Open', 'Closed']).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};
