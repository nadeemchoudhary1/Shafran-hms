import { z } from 'zod';
import {
  CONSULTATION_STATUSES,
  TREATMENT_RESPONSES,
  DIAGNOSIS_TYPES,
  INVESTIGATION_TYPES,
} from '../config/consultationStatus.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (expected YYYY-MM-DD)');

const diagnosisEntry = z.object({
  name: z.string().trim().min(1).max(200),
  code: z.string().trim().max(50).optional(),
  type: z.enum(DIAGNOSIS_TYPES).optional(),
  notes: z.string().trim().max(500).optional(),
});

const investigationEntry = z.object({
  type: z.enum(INVESTIGATION_TYPES),
  name: z.string().trim().min(1).max(200),
  notes: z.string().trim().max(500).optional(),
});

// Fields a doctor may set when creating/editing the clinical body of a
// consultation — deliberately excludes patientId/visitId/appointmentId/
// doctorId/status/finalizedAt/finalizedBy/createdBy/updatedBy/amendments,
// which are either derived server-side or only reachable through a
// dedicated endpoint (finalize/amend).
const clinicalFields = {
  chiefComplaint: z.string().trim().min(1).max(1000),
  symptoms: z.string().trim().max(1000).optional(),
  history: z.string().trim().max(2000).optional(),
  examination: z.string().trim().max(2000).optional(),
  assessment: z.string().trim().max(2000).optional(),
  diagnosisNotes: z.string().trim().max(2000).optional(),
  diagnoses: z.array(diagnosisEntry).max(20).optional(),
  investigations: z.array(investigationEntry).max(20).optional(),
  treatmentPlan: z.string().trim().max(2000).optional(),
  advice: z.string().trim().max(2000).optional(),
  doctorNotes: z.string().trim().max(2000).optional(),
  referral: z.string().trim().max(500).optional(),
  notes: z.string().trim().max(2000).optional(),
  followUpRequired: z.boolean().optional(),
  followUpDate: z.coerce.date().optional(),
  followUpInstructions: z.string().trim().max(1000).optional(),
  treatmentResponse: z.enum(TREATMENT_RESPONSES).optional(),
};

export const idParamSchema = {
  params: z.object({ id: objectId }),
};

export const listConsultationsSchema = {
  query: z.object({
    patientId: objectId.optional(),
    visitId: objectId.optional(),
    doctorId: objectId.optional(),
    date: dateStr.optional(),
    status: z.enum(CONSULTATION_STATUSES).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const createConsultationSchema = {
  body: z.object({
    visitId: objectId,
    // Optional — if supplied, must match the visit's own patient/
    // appointment (validated in the service); if omitted, derived from
    // the visit directly.
    patientId: objectId.optional(),
    appointmentId: objectId.optional(),
    // Only ever honored when the caller is admin — a doctor's own
    // consultations are always attributed to themselves regardless of
    // what this says. See consultationService.createConsultation.
    doctorId: objectId.optional(),
    ...clinicalFields,
    status: z.enum(['Draft', 'In Progress']).optional(),
  }),
};

export const updateConsultationSchema = {
  body: z
    .object({
      ...Object.fromEntries(
        Object.entries(clinicalFields).map(([key, schema]) => [
          key,
          key === 'chiefComplaint' ? schema.optional() : schema,
        ]),
      ),
      // Free movement between the two non-terminal states only — reaching
      // Finalized/Amended requires the dedicated finalize/amend endpoints,
      // which also stamp finalizedAt/finalizedBy server-side.
      status: z.enum(['Draft', 'In Progress']).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};

export const amendConsultationSchema = {
  body: z.object({
    reason: z.string().trim().min(5).max(500),
    changes: z
      .object(
        Object.fromEntries(
          Object.entries(clinicalFields).map(([key, schema]) => [
            key,
            key === 'chiefComplaint' ? schema.optional() : schema,
          ]),
        ),
      )
      .refine((data) => Object.keys(data).length > 0, { message: 'No fields to amend' }),
  }),
};

export const ALLOWED_PATIENT_REPORT_SECTIONS = [
  'patientInfo',
  'visitInfo',
  'medicalHistory',
  'chiefComplaint',
  'findings',
  'diagnosis',
  'prescription',
  'labResults',
  'radiology',
  'treatmentPlan',
  'followUp',
  'doctorInfo',
  'doctorNotes',
];

export const DEFAULT_PATIENT_REPORT_SECTIONS = [
  'patientInfo',
  'visitInfo',
  'chiefComplaint',
  'diagnosis',
  'prescription',
  'treatmentPlan',
  'followUp',
  'doctorInfo',
];

export const updatePatientReportConfigSchema = {
  params: z.object({ id: objectId }),
  body: z.object({
    sharedSections: z
      .array(z.enum(ALLOWED_PATIENT_REPORT_SECTIONS))
      .transform((arr) => Array.from(new Set(arr))),
  }),
};

