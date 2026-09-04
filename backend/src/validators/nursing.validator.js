import { z } from 'zod';
import { NOTE_TYPES } from '../config/ipdStatus.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

export const admissionIdParamSchema = {
  params: z.object({ admissionId: objectId }),
};

export const noteIdParamSchema = {
  params: z.object({ admissionId: objectId, noteId: objectId }),
};

export const listPageSchema = {
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional(),
  }),
};

export const recordVitalsSchema = {
  body: z
    .object({
      temperatureC: z.number().min(25).max(45).optional(),
      heartRate: z.number().min(20).max(250).optional(),
      respiratoryRate: z.number().min(4).max(60).optional(),
      bpSystolic: z.number().min(40).max(260).optional(),
      bpDiastolic: z.number().min(20).max(200).optional(),
      spo2: z.number().min(0).max(100).optional(),
      weightKg: z.number().min(0).max(500).optional(),
      heightCm: z.number().min(0).max(250).optional(),
      painScore: z.number().min(0).max(10).optional(),
      remarks: z.string().trim().max(500).optional(),
    })
    .refine(
      (data) =>
        ['temperatureC', 'heartRate', 'respiratoryRate', 'bpSystolic', 'bpDiastolic', 'spo2', 'weightKg', 'heightCm', 'painScore'].some(
          (f) => data[f] !== undefined,
        ),
      { message: 'At least one vital reading must be provided' },
    ),
};

export const createNoteSchema = {
  body: z.object({
    noteType: z.enum(NOTE_TYPES).optional(),
    content: z.string().trim().min(1).max(3000),
  }),
};

export const amendNoteSchema = {
  body: z.object({
    content: z.string().trim().min(1).max(3000).optional(),
    noteType: z.enum(NOTE_TYPES).optional(),
    reason: z.string().trim().min(5).max(500),
  }),
};
