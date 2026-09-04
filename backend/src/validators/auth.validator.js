import { z } from 'zod';

export const loginSchema = {
  body: z.object({
    identifier: z.string().trim().min(1, 'Email or phone is required').max(254),
    password: z.string().min(1, 'Password is required').max(200),
  }),
};
