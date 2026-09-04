import { z } from 'zod';
import { RADIOLOGY_STATUSES, RADIOLOGY_PRIORITIES, RADIOLOGY_MODALITIES } from '../config/radiologyStatus.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (expected YYYY-MM-DD)');

export const idParamSchema = {
  params: z.object({ id: objectId }),
};

export const fileIdParamSchema = {
  params: z.object({ fileId: objectId }),
};

export const listRequestsSchema = {
  query: z.object({
    requestNo: z.string().trim().max(30).optional(),
    patientId: objectId.optional(),
    doctorId: objectId.optional(),
    department: z.string().trim().max(120).optional(),
    modality: z.enum(RADIOLOGY_MODALITIES).optional(),
    date: dateStr.optional(),
    dateFrom: dateStr.optional(),
    dateTo: dateStr.optional(),
    status: z.enum(RADIOLOGY_STATUSES).optional(),
    priority: z.enum(RADIOLOGY_PRIORITIES).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const createRequestSchema = {
  body: z.object({
    visitId: objectId,
    patientId: objectId.optional(),
    consultationId: objectId.optional(),
    doctorId: objectId.optional(),
    departmentCode: z.string().trim().max(120).optional(),
    modality: z.enum(RADIOLOGY_MODALITIES),
    studyCatalogId: objectId.optional(),
    studyName: z.string().trim().min(1).max(200),
    clinicalIndication: z.string().trim().max(1000).optional(),
    priority: z.enum(RADIOLOGY_PRIORITIES).optional(),
  }),
};

export const updateRequestSchema = {
  body: z
    .object({
      departmentCode: z.string().trim().max(120).optional(),
      priority: z.enum(RADIOLOGY_PRIORITIES).optional(),
      clinicalIndication: z.string().trim().max(1000).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};

export const updateStatusSchema = {
  body: z.object({ status: z.enum(RADIOLOGY_STATUSES) }),
};

export const scheduleSchema = {
  body: z.object({ scheduledAt: z.coerce.date() }),
};

export const completeImagingSchema = {
  body: z.object({ remarks: z.string().trim().max(500).optional() }).optional().default({}),
};

const reportFields = {
  findings: z.string().trim().max(4000).optional(),
  impression: z.string().trim().max(2000).optional(),
  remarks: z.string().trim().max(1000).optional(),
};

export const enterReportSchema = {
  body: z
    .object(reportFields)
    .refine((data) => Object.keys(data).length > 0, { message: 'No report fields provided' }),
};

export const verifyReportSchema = {
  body: z.object({}).optional().default({}),
};

export const correctReportSchema = {
  body: z.object({
    reason: z.string().trim().min(5).max(500),
    changes: z.object(reportFields).refine((data) => Object.keys(data).length > 0, {
      message: 'No fields to correct',
    }),
  }),
};

// ---------------------------------------------------------------------------
// Study catalog
// ---------------------------------------------------------------------------

export const studyIdParamSchema = {
  params: z.object({ id: objectId }),
};

export const listStudiesSchema = {
  query: z.object({
    q: z.string().trim().max(150).optional(),
    modality: z.enum(RADIOLOGY_MODALITIES).optional(),
    isActive: z.coerce.boolean().optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const createStudySchema = {
  body: z.object({
    modality: z.enum(RADIOLOGY_MODALITIES),
    studyName: z.string().trim().min(1).max(200),
    code: z.string().trim().max(30).optional(),
    description: z.string().trim().max(500).optional(),
  }),
};

export const updateStudySchema = {
  body: z
    .object({
      modality: z.enum(RADIOLOGY_MODALITIES).optional(),
      studyName: z.string().trim().min(1).max(200).optional(),
      code: z.string().trim().max(30).optional(),
      description: z.string().trim().max(500).optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};
