import { z } from 'zod';
import { STAFF_ROLE_KEYS, PERMISSION_KEY_SET } from '../config/permissionCatalog.js';

const objectId = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

const permissionKey = z.string().refine((key) => PERMISSION_KEY_SET.has(key), {
  message: 'Unknown permission key',
});

export const idParamSchema = {
  params: z.object({ id: objectId }),
};

export const listUsersSchema = {
  query: z.object({
    q: z.string().trim().max(150).optional(),
    role: z.enum(STAFF_ROLE_KEYS).optional(),
    department: z.string().trim().max(120).optional(),
    designation: z.string().trim().max(120).optional(),
    status: z.enum(['active', 'inactive']).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const createUserSchema = {
  body: z
    .object({
      name: z.string().trim().min(2).max(120),
      email: z.string().trim().toLowerCase().email().optional(),
      phone: z
        .string()
        .trim()
        .regex(/^[0-9+\-\s()]{6,20}$/, 'Invalid phone number')
        .optional(),
      role: z.enum(STAFF_ROLE_KEYS),
      department: z.string().trim().max(120).optional(),
      designation: z.string().trim().max(120).optional(),
      tempPassword: z.string().min(10).max(200),
    })
    .superRefine((data, ctx) => {
      if (!data.email && !data.phone) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Either email or phone is required',
          path: ['email'],
        });
      }
    }),
};

export const updateUserSchema = {
  body: z
    .object({
      name: z.string().trim().min(2).max(120).optional(),
      phone: z
        .string()
        .trim()
        .regex(/^[0-9+\-\s()]{6,20}$/, 'Invalid phone number')
        .optional(),
      department: z.string().trim().max(120).optional(),
      designation: z.string().trim().max(120).optional(),
      staffStatus: z.enum(['Active', 'On Leave', 'Suspended']).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};

export const updateStatusSchema = {
  body: z.object({ isActive: z.boolean() }),
};

export const updateRoleSchema = {
  body: z.object({ role: z.enum(STAFF_ROLE_KEYS) }),
};

export const updatePermissionsSchema = {
  body: z
    .object({
      add: z.array(permissionKey).default([]),
      remove: z.array(permissionKey).default([]),
    })
    .refine((data) => data.add.length > 0 || data.remove.length > 0, {
      message: 'Provide at least one permission to add or remove',
    }),
};
