import { z } from 'zod';
import {
  ADMISSION_STATUSES,
  ADMISSION_TYPES,
  WARD_TYPES,
  BED_STATUSES,
} from '../config/ipdStatus.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (expected YYYY-MM-DD)');

export const idParamSchema = {
  params: z.object({ id: objectId }),
};

// ---------------------------------------------------------------------------
// Wards
// ---------------------------------------------------------------------------

export const listWardsSchema = {
  query: z.object({
    isActive: z.coerce.boolean().optional(),
    wardType: z.enum(WARD_TYPES).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional(),
  }),
};

export const createWardSchema = {
  body: z.object({
    name: z.string().trim().min(1).max(150),
    wardType: z.enum(WARD_TYPES).optional(),
    departmentCode: z.string().trim().max(120).optional(),
    floor: z.string().trim().max(50).optional(),
  }),
};

export const updateWardSchema = {
  body: z
    .object({
      name: z.string().trim().min(1).max(150).optional(),
      wardType: z.enum(WARD_TYPES).optional(),
      departmentCode: z.string().trim().max(120).optional(),
      floor: z.string().trim().max(50).optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};

// ---------------------------------------------------------------------------
// Rooms
// ---------------------------------------------------------------------------

export const listRoomsSchema = {
  query: z.object({
    wardId: objectId.optional(),
    isActive: z.coerce.boolean().optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(500).optional(),
  }),
};

export const createRoomSchema = {
  body: z.object({
    wardId: objectId,
    roomNumber: z.string().trim().min(1).max(50),
    roomType: z.string().trim().max(100).optional(),
  }),
};

export const updateRoomSchema = {
  body: z
    .object({
      wardId: objectId.optional(),
      roomNumber: z.string().trim().min(1).max(50).optional(),
      roomType: z.string().trim().max(100).optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};

// ---------------------------------------------------------------------------
// Beds
// ---------------------------------------------------------------------------

export const listBedsSchema = {
  query: z.object({
    wardId: objectId.optional(),
    roomId: objectId.optional(),
    status: z.enum(BED_STATUSES).optional(),
    isActive: z.coerce.boolean().optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(500).optional(),
  }),
};

export const createBedSchema = {
  body: z.object({
    wardId: objectId,
    roomId: objectId,
    bedNumber: z.string().trim().min(1).max(50),
    bedType: z.string().trim().max(100).optional(),
  }),
};

export const updateBedSchema = {
  body: z
    .object({
      bedNumber: z.string().trim().min(1).max(50).optional(),
      bedType: z.string().trim().max(100).optional(),
      status: z.enum(BED_STATUSES).optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};

// ---------------------------------------------------------------------------
// Admissions
// ---------------------------------------------------------------------------

export const listAdmissionsSchema = {
  query: z.object({
    patientId: objectId.optional(),
    doctorId: objectId.optional(),
    wardId: objectId.optional(),
    status: z.enum(ADMISSION_STATUSES).optional(),
    dateFrom: dateStr.optional(),
    dateTo: dateStr.optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const createAdmissionSchema = {
  body: z.object({
    patientId: objectId,
    admittingDoctorId: objectId.optional(),
    admissionType: z.enum(ADMISSION_TYPES).optional(),
    departmentCode: z.string().trim().max(120).optional(),
    reason: z.string().trim().min(1).max(1000),
    diagnosis: z.string().trim().max(1000).optional(),
  }),
};

export const updateAdmissionSchema = {
  body: z
    .object({
      admittingDoctorId: objectId.optional(),
      admissionType: z.enum(ADMISSION_TYPES).optional(),
      departmentCode: z.string().trim().max(120).optional(),
      reason: z.string().trim().min(1).max(1000).optional(),
      diagnosis: z.string().trim().max(1000).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};

export const updateAdmissionStatusSchema = {
  body: z.object({ status: z.enum(ADMISSION_STATUSES) }),
};

export const assignBedSchema = {
  body: z.object({ bedId: objectId }),
};

export const releaseBedSchema = {
  body: z.object({ reason: z.string().trim().max(300).optional() }).optional().default({}),
};

export const transferSchema = {
  body: z.object({
    bedId: objectId,
    reason: z.string().trim().max(300).optional(),
  }),
};

export const dischargeSchema = {
  body: z.object({
    dischargeReason: z.string().trim().min(1).max(1000),
    dischargeSummary: z.string().trim().max(3000).optional(),
  }),
};

export const admissionIdParamSchema = {
  params: z.object({ admissionId: objectId }),
};
