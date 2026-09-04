import { z } from 'zod';
import { PRESCRIPTION_STATUSES } from '../config/pharmacyStatus.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (expected YYYY-MM-DD)');

export const idParamSchema = { params: z.object({ id: objectId }) };

// ---------------------------------------------------------------------------
// Medicines (catalog)
// ---------------------------------------------------------------------------

export const listMedicinesSchema = {
  query: z.object({
    q: z.string().trim().max(150).optional(),
    category: z.string().trim().max(100).optional(),
    isActive: z.coerce.boolean().optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const createMedicineSchema = {
  body: z.object({
    name: z.string().trim().min(1).max(200),
    genericName: z.string().trim().max(200).optional(),
    brandName: z.string().trim().max(200).optional(),
    dosageForm: z.string().trim().max(100).optional(),
    strength: z.string().trim().max(50).optional(),
    unit: z.string().trim().max(30).optional(),
    category: z.string().trim().max(100).optional(),
    minStock: z.coerce.number().int().min(0).optional(),
  }),
};

export const updateMedicineSchema = {
  body: z
    .object({
      name: z.string().trim().min(1).max(200).optional(),
      genericName: z.string().trim().max(200).optional(),
      brandName: z.string().trim().max(200).optional(),
      dosageForm: z.string().trim().max(100).optional(),
      strength: z.string().trim().max(50).optional(),
      unit: z.string().trim().max(30).optional(),
      category: z.string().trim().max(100).optional(),
      minStock: z.coerce.number().int().min(0).optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};

// ---------------------------------------------------------------------------
// Batches / stock
// ---------------------------------------------------------------------------

export const listBatchesSchema = {
  query: z.object({
    medicineId: objectId.optional(),
    batchNumber: z.string().trim().max(100).optional(),
    supplier: z.string().trim().max(200).optional(),
    status: z.enum(['Normal', 'Low Stock', 'Near Expiry', 'Expired']).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const createBatchSchema = {
  body: z.object({
    medicineId: objectId,
    batchNumber: z.string().trim().min(1).max(100),
    expiryDate: z.coerce.date(),
    supplier: z.string().trim().max(200).optional(),
    purchasePrice: z.coerce.number().min(0),
    issuePrice: z.coerce.number().min(0),
    quantity: z.coerce.number().int().min(1),
    location: z.string().trim().max(200).optional(),
    minStock: z.coerce.number().int().min(0).optional(),
  }),
};

export const updateBatchSchema = {
  body: z
    .object({
      supplier: z.string().trim().max(200).optional(),
      issuePrice: z.coerce.number().min(0).optional(),
      location: z.string().trim().max(200).optional(),
      minStock: z.coerce.number().int().min(0).optional(),
      status: z.enum(['Active', 'Inactive']).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};

export const listTransactionsSchema = {
  query: z.object({
    medicineId: objectId.optional(),
    batchId: objectId.optional(),
    transactionType: z
      .enum(['STOCK_IN', 'MEDICINE_ISSUE', 'ADJUSTMENT', 'RETURN', 'EXPIRED', 'DAMAGED'])
      .optional(),
    dateFrom: dateStr.optional(),
    dateTo: dateStr.optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const adjustStockSchema = {
  body: z.object({
    batchId: objectId,
    quantity: z.coerce.number().int().refine((v) => v !== 0, 'quantity must not be zero'),
    reason: z.string().trim().min(5).max(500),
  }),
};

// ---------------------------------------------------------------------------
// Prescriptions
// ---------------------------------------------------------------------------

const prescriptionItemInput = z.object({
  medicineId: objectId,
  dosage: z.string().trim().max(100).optional(),
  frequency: z.string().trim().max(100).optional(),
  route: z.string().trim().max(50).optional(),
  duration: z.string().trim().max(100).optional(),
  quantity: z.coerce.number().int().min(1),
  unit: z.string().trim().max(30).optional(),
  instructions: z.string().trim().max(500).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const listPrescriptionsSchema = {
  query: z.object({
    patientId: objectId.optional(),
    visitId: objectId.optional(),
    doctorId: objectId.optional(),
    status: z.enum(PRESCRIPTION_STATUSES).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const createPrescriptionSchema = {
  body: z.object({
    visitId: objectId,
    patientId: objectId.optional(),
    consultationId: objectId,
    doctorId: objectId.optional(),
    instructions: z.string().trim().max(1000).optional(),
    notes: z.string().trim().max(1000).optional(),
    items: z.array(prescriptionItemInput).min(1).max(30),
  }),
};

export const updatePrescriptionSchema = {
  body: z
    .object({
      instructions: z.string().trim().max(1000).optional(),
      notes: z.string().trim().max(1000).optional(),
      items: z.array(prescriptionItemInput).min(1).max(30).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};

// ---------------------------------------------------------------------------
// Medicine issues
// ---------------------------------------------------------------------------

const issueItemInput = z.object({
  medicineId: objectId,
  quantity: z.coerce.number().int().min(1),
});

export const listIssuesSchema = {
  query: z.object({
    patientId: objectId.optional(),
    prescriptionId: objectId.optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const createIssueSchema = {
  body: z.object({
    prescriptionId: objectId,
    // Batch is never client-selected — the server chooses via FEFO. The
    // client only says which medicine and how much.
    items: z.array(issueItemInput).min(1).max(30),
    notes: z.string().trim().max(500).optional(),
  }),
};

export const returnIssueSchema = {
  body: z.object({
    issueId: objectId,
    medicineId: objectId,
    quantity: z.coerce.number().int().min(1),
    reason: z.string().trim().min(5).max(500),
  }),
};
