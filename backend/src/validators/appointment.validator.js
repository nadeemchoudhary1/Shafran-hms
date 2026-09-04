import { z } from 'zod';
import { APPOINTMENT_STATUSES, APPOINTMENT_TYPES } from '../config/appointmentStatus.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (expected YYYY-MM-DD)');
const timeStr = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Invalid time (expected HH:MM, 24h)');

export const idParamSchema = {
  params: z.object({ id: objectId }),
};

export const listAppointmentsSchema = {
  query: z.object({
    patientId: objectId.optional(),
    doctorId: objectId.optional(),
    department: z.string().trim().max(120).optional(),
    date: dateStr.optional(),
    dateFrom: dateStr.optional(),
    dateTo: dateStr.optional(),
    status: z.enum(APPOINTMENT_STATUSES).optional(),
    appointmentType: z.enum(APPOINTMENT_TYPES).optional(),
    // Opt-in only — see appointmentService.js's REF_POPULATE. Off by
    // default so the response shape (patientId/doctorId as plain ids)
    // never changes for an existing caller that doesn't ask for this.
    populate: z.coerce.boolean().optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const createAppointmentSchema = {
  body: z.object({
    // Required for staff-created appointments; ignored and re-derived from
    // the token for a patient self-booking (never trusted either way).
    patientId: objectId.optional(),
    doctorId: objectId,
    departmentCode: z.string().trim().max(120).optional(),
    date: dateStr,
    time: timeStr,
    endTime: timeStr.optional(),
    appointmentType: z.enum(APPOINTMENT_TYPES),
    visitType: z.string().trim().max(120).optional(),
    reason: z.string().trim().max(500).optional(),
    notes: z.string().trim().max(1000).optional(),
  }),
};

export const rescheduleAppointmentSchema = {
  body: z
    .object({
      date: dateStr.optional(),
      time: timeStr.optional(),
      endTime: timeStr.optional(),
      notes: z.string().trim().max(1000).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};

export const updateStatusSchema = {
  body: z.object({ status: z.enum(APPOINTMENT_STATUSES) }),
};
