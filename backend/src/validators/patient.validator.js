import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

const MIN_DOB = new Date('1900-01-01');

const phone = z
  .string()
  .trim()
  .regex(/^[0-9+\-\s()]{6,20}$/, 'Invalid phone number');

const email = z.string().trim().toLowerCase().email();

const genderEnum = z.enum(['Male', 'Female', 'Other']);
const statusEnum = z.enum(['Active', 'Inactive']);

const dob = z.coerce
  .date()
  .min(MIN_DOB, 'Date of birth is out of range')
  .max(new Date(), 'Date of birth cannot be in the future');

// Fields a receptionist/admin may set. `mrn`, `status` on create, `userId`,
// `registrationChannel`, `createdBy`, `updatedBy` are always server-derived
// — never accepted from the client.
const staffPatientFields = {
  name: z.string().trim().min(2).max(150),
  gender: genderEnum,
  dob: dob.optional(),
  phone,
  whatsapp: phone.optional(),
  email: email.optional(),
  nationality: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional(),
  preferredLanguage: z.string().trim().max(50).optional(),
  address: z.string().trim().max(500).optional(),
  emergencyContact: z.string().trim().max(300).optional(),
  passportId: z.string().trim().max(50).optional(),
  referredBy: z.string().trim().max(150).optional(),
  departmentCode: z.string().trim().max(120).optional(),
  primaryDoctorId: objectId.optional(),
};

export const idParamSchema = {
  params: z.object({ id: objectId }),
};

export const listPatientsSchema = {
  query: z.object({
    q: z.string().trim().max(150).optional(),
    status: statusEnum.optional(),
    department: z.string().trim().max(120).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

export const searchPatientsSchema = {
  query: z.object({
    q: z.string().trim().min(1).max(150),
    limit: z.coerce.number().int().min(1).max(50).optional(),
  }),
};

export const createPatientSchema = {
  body: z.object({
    ...staffPatientFields,
    // Reception explicitly overrides a duplicate-candidate warning — the
    // "Create New Profile Anyway" path from the existing frontend workflow.
    force: z.boolean().optional(),
  }),
};

// Superset of every field any caller (staff or the patient themselves)
// might be allowed to touch. Which subset is actually permitted for the
// current caller is enforced in the service layer (see
// PATIENT_SELF_EDITABLE_FIELDS in patientService.js), not here — this
// schema only guarantees each field is well-formed if present.
export const updatePatientSchema = {
  body: z
    .object({
      ...Object.fromEntries(Object.entries(staffPatientFields).map(([k, v]) => [k, v.optional()])),
      status: statusEnum.optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'No fields to update' }),
};

const selfRegisterPatientForm = z.object({
  name: staffPatientFields.name,
  gender: genderEnum,
  dob: dob.optional(),
  phone,
  whatsapp: phone.optional(),
  email: email.optional(),
  nationality: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional(),
  preferredLanguage: z.string().trim().max(50).optional(),
  address: z.string().trim().max(500).optional(),
  emergencyContact: z.string().trim().max(300).optional(),
  passportId: z.string().trim().max(50).optional(),
});

export const registerPatientSchema = {
  body: z
    .object({
      patientForm: selfRegisterPatientForm,
      accountForm: z.object({ password: z.string().min(10).max(200) }),
      createNewAnyway: z.boolean().optional(),
    })
    .superRefine((data, ctx) => {
      if (!data.patientForm.email && !data.patientForm.phone) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Either email or phone is required',
          path: ['patientForm', 'email'],
        });
      }
    }),
};

export const linkPatientAccountSchema = {
  body: z
    .object({
      patientId: objectId,
      accountForm: z.object({
        email: email.optional(),
        phone: phone.optional(),
        password: z.string().min(10).max(200),
      }),
    })
    .superRefine((data, ctx) => {
      if (!data.accountForm.email && !data.accountForm.phone) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Either email or phone is required to verify ownership',
          path: ['accountForm', 'email'],
        });
      }
    }),
};
