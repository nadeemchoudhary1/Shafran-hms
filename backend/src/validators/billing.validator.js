import { z } from 'zod';
import {
  BILL_STATUSES,
  PAYMENT_STATUSES,
  BILL_ITEM_SOURCE_TYPES,
  DISCOUNT_TYPES,
  PAYMENT_METHODS,
} from '../config/billingStatus.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (expected YYYY-MM-DD)');
const minorAmount = z.number().int().min(0).max(100_000_000_00); // sanity cap: 100,000,000 currency units

export const idParamSchema = {
  params: z.object({ id: objectId }),
};

// ---------------------------------------------------------------------------
// Service catalog
// ---------------------------------------------------------------------------

export const listServicesSchema = {
  query: z.object({
    category: z.enum(BILL_ITEM_SOURCE_TYPES).optional(),
    isActive: z.coerce.boolean().optional(),
    q: z.string().trim().max(150).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional(),
  }),
};

export const createServiceSchema = {
  body: z.object({
    serviceCode: z.string().trim().min(1).max(30),
    name: z.string().trim().min(1).max(200),
    category: z.enum(BILL_ITEM_SOURCE_TYPES).optional(),
    description: z.string().trim().max(500).optional(),
    defaultPriceMinor: minorAmount,
    taxRatePercent: z.number().min(0).max(100).optional(),
  }),
};

export const updateServiceSchema = {
  body: z
    .object({
      name: z.string().trim().min(1).max(200).optional(),
      category: z.enum(BILL_ITEM_SOURCE_TYPES).optional(),
      description: z.string().trim().max(500).optional(),
      defaultPriceMinor: minorAmount.optional(),
      taxRatePercent: z.number().min(0).max(100).optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};

// ---------------------------------------------------------------------------
// Bills
// ---------------------------------------------------------------------------

const billItemInput = z.object({
  sourceType: z.enum(BILL_ITEM_SOURCE_TYPES),
  sourceRefId: objectId.optional(),
  serviceCode: z.string().trim().max(30).optional(),
  description: z.string().trim().min(1).max(300),
  quantity: z.number().int().min(1).max(100000),
  unitPriceMinor: minorAmount,
  taxRatePercent: z.number().min(0).max(100).optional(),
});

export const listBillsSchema = {
  query: z.object({
    patientId: objectId.optional(),
    visitId: objectId.optional(),
    admissionId: objectId.optional(),
    billNo: z.string().trim().max(40).optional(),
    billStatus: z.enum(BILL_STATUSES).optional(),
    paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
    dateFrom: dateStr.optional(),
    dateTo: dateStr.optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const createBillSchema = {
  body: z.object({
    patientId: objectId,
    visitId: objectId,
    admissionId: objectId.optional(),
    dueDate: z.coerce.date().optional(),
    items: z.array(billItemInput).max(100).optional(),
    discountType: z.enum(DISCOUNT_TYPES).optional(),
    discountValue: z.number().min(0).optional(),
    discountReason: z.string().trim().max(300).optional(),
    currency: z.string().trim().max(10).optional(),
    notes: z.string().trim().max(1000).optional(),
  }),
};

export const updateBillSchema = {
  body: z
    .object({
      items: z.array(billItemInput).max(100).optional(),
      discountType: z.enum(DISCOUNT_TYPES).optional(),
      discountValue: z.number().min(0).optional(),
      discountReason: z.string().trim().max(300).optional(),
      dueDate: z.coerce.date().optional(),
      notes: z.string().trim().max(1000).optional(),
      admissionId: objectId.optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};

export const cancelBillSchema = {
  body: z.object({ reason: z.string().trim().min(1).max(500) }),
};

export const addItemSchema = {
  body: billItemInput,
};

export const chargeFromSourceSchema = {
  body: z.object({
    sourceId: objectId,
    description: z.string().trim().min(1).max(300),
    quantity: z.number().int().min(1).max(1000).optional(),
    unitPriceMinor: minorAmount,
    taxRatePercent: z.number().min(0).max(100).optional(),
    serviceCode: z.string().trim().max(30).optional(),
  }),
};

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

export const listPaymentsSchema = {
  query: z.object({
    patientId: objectId.optional(),
    billId: objectId.optional(),
    method: z.enum(PAYMENT_METHODS).optional(),
    dateFrom: dateStr.optional(),
    dateTo: dateStr.optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const recordPaymentSchema = {
  body: z.object({
    amountMinor: z.number().int().min(1).max(100_000_000_00),
    method: z.enum(PAYMENT_METHODS),
    referenceNumber: z.string().trim().max(100).optional(),
    notes: z.string().trim().max(500).optional(),
  }),
};

export const refundPaymentSchema = {
  body: z.object({
    amountMinor: z.number().int().min(1).max(100_000_000_00),
    reason: z.string().trim().min(1).max(500),
  }),
};
