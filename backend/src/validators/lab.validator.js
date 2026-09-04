import { z } from 'zod';
import { LAB_ORDER_STATUSES, LAB_PRIORITIES, ABNORMAL_FLAGS } from '../config/labStatus.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (expected YYYY-MM-DD)');

const testOrderEntry = z.object({
  catalogId: objectId.optional(),
  name: z.string().trim().min(1).max(200),
  code: z.string().trim().max(30).optional(),
});

export const idParamSchema = {
  params: z.object({ id: objectId }),
};

export const listOrdersSchema = {
  query: z.object({
    orderNo: z.string().trim().max(30).optional(),
    patientId: objectId.optional(),
    doctorId: objectId.optional(),
    department: z.string().trim().max(120).optional(),
    date: dateStr.optional(),
    dateFrom: dateStr.optional(),
    dateTo: dateStr.optional(),
    status: z.enum(LAB_ORDER_STATUSES).optional(),
    priority: z.enum(LAB_PRIORITIES).optional(),
    test: z.string().trim().max(200).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const createOrderSchema = {
  body: z.object({
    visitId: objectId,
    patientId: objectId.optional(),
    consultationId: objectId.optional(),
    doctorId: objectId.optional(),
    departmentCode: z.string().trim().max(120).optional(),
    tests: z.array(testOrderEntry).min(1).max(30),
    priority: z.enum(LAB_PRIORITIES).optional(),
    clinicalIndication: z.string().trim().max(1000).optional(),
  }),
};

export const updateOrderSchema = {
  body: z
    .object({
      departmentCode: z.string().trim().max(120).optional(),
      priority: z.enum(LAB_PRIORITIES).optional(),
      clinicalIndication: z.string().trim().max(1000).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};

export const updateStatusSchema = {
  body: z.object({ status: z.enum(LAB_ORDER_STATUSES) }),
};

export const collectSampleSchema = {
  body: z.object({
    sampleType: z.string().trim().min(1).max(100),
    remarks: z.string().trim().max(500).optional(),
  }),
};

const resultEntry = z.object({
  name: z.string().trim().min(1).max(200),
  resultValue: z.string().trim().min(1).max(500),
  unit: z.string().trim().max(30).optional(),
  referenceRange: z.string().trim().max(200).optional(),
  abnormalFlag: z.enum(ABNORMAL_FLAGS).optional(),
  remarks: z.string().trim().max(500).optional(),
});

export const enterResultsSchema = {
  body: z.object({
    results: z.array(resultEntry).min(1).max(30),
  }),
};

export const verifyOrderSchema = {
  body: z.object({ remarks: z.string().trim().max(500).optional() }).optional().default({}),
};

export const correctOrderSchema = {
  body: z.object({
    reason: z.string().trim().min(5).max(500),
    changes: z
      .object({
        results: z.array(resultEntry).min(1).max(30).optional(),
      })
      .refine((data) => Object.keys(data).length > 0, { message: 'No fields to correct' }),
  }),
};

// ---------------------------------------------------------------------------
// Lab test catalog
// ---------------------------------------------------------------------------

export const testCatalogIdParamSchema = {
  params: z.object({ id: objectId }),
};

export const listTestCatalogSchema = {
  query: z.object({
    q: z.string().trim().max(150).optional(),
    category: z.string().trim().max(100).optional(),
    isActive: z.coerce.boolean().optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const createTestCatalogSchema = {
  body: z.object({
    name: z.string().trim().min(1).max(200),
    code: z.string().trim().max(30).optional(),
    category: z.string().trim().max(100).optional(),
    specimenType: z.string().trim().max(100).optional(),
    unit: z.string().trim().max(30).optional(),
    referenceRange: z.string().trim().max(200).optional(),
  }),
};

export const updateTestCatalogSchema = {
  body: z
    .object({
      name: z.string().trim().min(1).max(200).optional(),
      code: z.string().trim().max(30).optional(),
      category: z.string().trim().max(100).optional(),
      specimenType: z.string().trim().max(100).optional(),
      unit: z.string().trim().max(30).optional(),
      referenceRange: z.string().trim().max(200).optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};
