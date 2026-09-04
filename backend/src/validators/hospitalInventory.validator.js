import { z } from 'zod';
import { ITEM_TYPES, CONDITIONS, ITEM_STATUSES, TRANSACTION_TYPES } from '../config/hospitalInventoryStatus.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (expected YYYY-MM-DD)');

export const idParamSchema = {
  params: z.object({ id: objectId }),
};

export const listItemsSchema = {
  query: z.object({
    q: z.string().trim().max(150).optional(),
    itemCode: z.string().trim().max(40).optional(),
    serialNumber: z.string().trim().max(120).optional(),
    category: z.string().trim().max(120).optional(),
    itemType: z.enum(ITEM_TYPES).optional(),
    department: z.string().trim().max(120).optional(),
    location: z.string().trim().max(150).optional(),
    status: z.enum(ITEM_STATUSES).optional(),
    condition: z.enum(CONDITIONS).optional(),
    lowStock: z.coerce.boolean().optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional(),
  }),
};

export const createItemSchema = {
  body: z.object({
    itemName: z.string().trim().min(1).max(200),
    category: z.string().trim().max(120).optional(),
    subcategory: z.string().trim().max(120).optional(),
    description: z.string().trim().max(1000).optional(),
    itemType: z.enum(ITEM_TYPES).optional(),
    brand: z.string().trim().max(120).optional(),
    model: z.string().trim().max(120).optional(),
    serialNumber: z.string().trim().max(120).optional(),
    quantity: z.number().int().min(0).max(1_000_000).optional(),
    unit: z.string().trim().max(30).optional(),
    location: z.string().trim().max(150).optional(),
    department: z.string().trim().max(120).optional(),
    wardId: objectId.optional(),
    roomId: objectId.optional(),
    condition: z.enum(CONDITIONS).optional(),
    purchaseDate: z.coerce.date().optional(),
    purchasePriceMinor: z.number().int().min(0).optional(),
    supplier: z.string().trim().max(200).optional(),
    warrantyExpiry: z.coerce.date().optional(),
    warrantyInfo: z.string().trim().max(500).optional(),
    minimumStock: z.number().int().min(0).optional(),
    notes: z.string().trim().max(1000).optional(),
  }),
};

export const updateItemSchema = {
  body: z
    .object({
      itemName: z.string().trim().min(1).max(200).optional(),
      category: z.string().trim().max(120).optional(),
      subcategory: z.string().trim().max(120).optional(),
      description: z.string().trim().max(1000).optional(),
      itemType: z.enum(ITEM_TYPES).optional(),
      brand: z.string().trim().max(120).optional(),
      model: z.string().trim().max(120).optional(),
      serialNumber: z.string().trim().max(120).optional(),
      unit: z.string().trim().max(30).optional(),
      location: z.string().trim().max(150).optional(),
      department: z.string().trim().max(120).optional(),
      wardId: objectId.optional(),
      roomId: objectId.optional(),
      condition: z.enum(CONDITIONS).optional(),
      purchaseDate: z.coerce.date().optional(),
      purchasePriceMinor: z.number().int().min(0).optional(),
      supplier: z.string().trim().max(200).optional(),
      warrantyExpiry: z.coerce.date().optional(),
      warrantyInfo: z.string().trim().max(500).optional(),
      minimumStock: z.number().int().min(0).optional(),
      notes: z.string().trim().max(1000).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};

export const stockQuantitySchema = {
  body: z.object({
    quantity: z.number().int().min(1).max(1_000_000),
    reason: z.string().trim().max(500).optional(),
    reference: z.string().trim().max(200).optional(),
    notes: z.string().trim().max(500).optional(),
  }),
};

export const adjustSchema = {
  body: z.object({
    delta: z.number().int().refine((v) => v !== 0, { message: 'delta cannot be zero' }),
    reason: z.string().trim().min(5).max(500),
  }),
};

export const assignSchema = {
  body: z.object({
    quantity: z.number().int().min(1).max(1_000_000),
    assignedTo: objectId.optional(),
    toLocation: z.string().trim().max(150).optional(),
    toDepartment: z.string().trim().max(120).optional(),
    reason: z.string().trim().max(500).optional(),
    reference: z.string().trim().max(200).optional(),
    notes: z.string().trim().max(500).optional(),
  }),
};

export const transferSchema = {
  body: z
    .object({
      toLocation: z.string().trim().max(150).optional(),
      toDepartment: z.string().trim().max(120).optional(),
      wardId: objectId.optional(),
      roomId: objectId.optional(),
      reason: z.string().trim().max(500).optional(),
      reference: z.string().trim().max(200).optional(),
      notes: z.string().trim().max(500).optional(),
    })
    .refine((data) => data.toLocation || data.toDepartment || data.wardId || data.roomId, {
      message: 'At least one of toLocation/toDepartment/wardId/roomId is required',
    }),
};

export const returnSchema = {
  body: z.object({
    quantity: z.number().int().min(1).max(1_000_000),
    reason: z.string().trim().max(500).optional(),
    reference: z.string().trim().max(200).optional(),
    notes: z.string().trim().max(500).optional(),
  }),
};

export const damageSchema = {
  body: z.object({
    quantity: z.number().int().min(1).max(1_000_000),
    fromBucket: z.enum(['availableQuantity', 'assignedQuantity']).optional(),
    reason: z.string().trim().min(1).max(500),
    notes: z.string().trim().max(500).optional(),
  }),
};

export const maintenanceSchema = {
  body: z.object({
    quantity: z.number().int().min(1).max(1_000_000),
    fromBucket: z.enum(['availableQuantity', 'assignedQuantity', 'damagedQuantity']).optional(),
    reason: z.string().trim().max(500).optional(),
    notes: z.string().trim().max(500).optional(),
  }),
};

export const maintenanceReturnSchema = {
  body: z.object({
    quantity: z.number().int().min(1).max(1_000_000),
    outcome: z.enum(['Repaired', 'Damaged']).optional(),
    reason: z.string().trim().max(500).optional(),
    notes: z.string().trim().max(500).optional(),
  }),
};

export const retireSchema = {
  body: z.object({
    quantity: z.number().int().min(1).max(1_000_000),
    fromBucket: z.enum(['availableQuantity', 'assignedQuantity', 'damagedQuantity', 'maintenanceQuantity']).optional(),
    reason: z.string().trim().min(1).max(500),
    notes: z.string().trim().max(500).optional(),
  }),
};

export const listTransactionsSchema = {
  query: z.object({
    itemId: objectId.optional(),
    transactionType: z.enum(TRANSACTION_TYPES).optional(),
    dateFrom: dateStr.optional(),
    dateTo: dateStr.optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional(),
  }),
};
