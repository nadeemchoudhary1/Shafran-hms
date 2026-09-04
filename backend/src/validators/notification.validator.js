import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

// z.coerce.boolean() is a footgun for query strings: it does `Boolean(v)`,
// so the literal string "false" coerces to `true` (any non-empty string
// is truthy). This explicitly maps the two string values a query param
// can actually carry.
const queryBoolean = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true')
  .optional();

export const idParamSchema = {
  params: z.object({ id: objectId }),
};

export const listNotificationsSchema = {
  query: z.object({
    isRead: queryBoolean,
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};
