import { Patient } from '../models/Patient.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { nextSequence } from '../utils/nextSequence.js';
import { escapeRegex } from '../utils/regexEscape.js';
import { hashPassword } from '../utils/password.js';
import { auditLog } from '../utils/auditLog.js';

const normalizePhone = (phone) => (phone ? phone.replace(/\D/g, '') : undefined);
const normalizeEmail = (email) => (email ? email.trim().toLowerCase() : undefined);

// MRN format: SH-YYYY-XXXXXX (per Step 3 task brief — supersedes
// DATABASE-SCHEMA.md's plain SH-000123, see backend/README.md deviations).
// The counter is keyed per-year so the numeric part resets to 000001 each
// January — the year prefix would be meaningless against a never-resetting
// global counter. nextSequence()'s underlying $inc is atomic, so concurrent
// registrations can never receive the same MRN.
const generateMrn = async () => {
  const year = new Date().getFullYear();
  const seq = await nextSequence(`patient-mrn-${year}`);
  return `SH-${year}-${String(seq).padStart(6, '0')}`;
};

/**
 * Server-side duplicate guard — never trust the client's claim that it
 * already searched. Matches on normalized phone OR email only (not name,
 * not passport), per ARCHITECTURE.md §7's dedup rule.
 */
const findDuplicateCandidate = async ({ phone, email }) => {
  const clauses = [];
  const phoneNormalized = normalizePhone(phone);
  const emailNormalized = normalizeEmail(email);
  if (phoneNormalized) clauses.push({ phoneNormalized });
  if (emailNormalized) clauses.push({ email: emailNormalized });
  if (clauses.length === 0) return null;

  return Patient.findOne({ $or: clauses });
};

// ---------------------------------------------------------------------------
// Response projection (§13) — never return the full document to every role.
// ---------------------------------------------------------------------------

const FULL_FIELDS = [
  '_id',
  'mrn',
  'name',
  'gender',
  'dob',
  'age',
  'phone',
  'whatsapp',
  'email',
  'nationality',
  'country',
  'preferredLanguage',
  'address',
  'emergencyContact',
  'passportId',
  'referredBy',
  'departmentCode',
  'primaryDoctorId',
  'status',
  'registrationChannel',
  'userId',
  'createdBy',
  'updatedBy',
  'createdAt',
  'updatedAt',
];

// Own-record view for the patient role: demographic fields, none of the
// internal registration/audit metadata (registrationChannel, createdBy,
// updatedBy, userId are how the system tracks the record, not something a
// patient portal needs to see).
const SELF_FIELDS = [
  '_id',
  'mrn',
  'name',
  'gender',
  'dob',
  'age',
  'phone',
  'whatsapp',
  'email',
  'nationality',
  'country',
  'preferredLanguage',
  'address',
  'emergencyContact',
  'passportId',
  'status',
];

// Clinical/support roles: only enough to identify the patient for their
// specific workflow. Row-level narrowing to "patients on my worklist" (per
// AUTHORIZATION-MATRIX.md §4) needs the Lab/Pharmacy/Radiology/Billing/IPD
// modules to exist first — until then this is a field-level minimization
// only, documented in backend/README.md.
const MINIMAL_FIELDS = ['_id', 'mrn', 'name', 'gender', 'dob', 'age', 'phone', 'status'];

const FIELDS_BY_ROLE = {
  admin: FULL_FIELDS,
  receptionist: FULL_FIELDS,
  doctor: FULL_FIELDS.filter((f) => !['createdBy', 'updatedBy', 'registrationChannel', 'userId'].includes(f)),
  lab: MINIMAL_FIELDS,
  pharmacist: MINIMAL_FIELDS,
  radiology: MINIMAL_FIELDS,
  nursing: MINIMAL_FIELDS,
  billing: MINIMAL_FIELDS,
  patient: SELF_FIELDS,
};

const projectPatient = (patientDoc, actor) => {
  const plain = patientDoc.toJSON ? patientDoc.toJSON() : patientDoc;
  const fields = FIELDS_BY_ROLE[actor.role] || MINIMAL_FIELDS;
  const projected = {};
  for (const field of fields) {
    if (field in plain) projected[field] = plain[field];
  }
  return projected;
};

// ---------------------------------------------------------------------------
// Authorization helpers
// ---------------------------------------------------------------------------

/**
 * Row-level ownership check (IDOR/BOLA guard). A patient-role caller may
 * only ever resolve their own record — 404, not 403, so the response can't
 * be used to enumerate whether another MRN/id exists.
 */
const assertCanAccessPatient = (actor, patientDoc) => {
  if (actor.role === 'patient' && String(patientDoc._id) !== actor.patientId) {
    throw new ApiError(404, 'Patient not found');
  }
};

const STAFF_EDITABLE_FIELDS = [
  'name',
  'gender',
  'dob',
  'phone',
  'whatsapp',
  'email',
  'nationality',
  'country',
  'preferredLanguage',
  'address',
  'emergencyContact',
  'passportId',
  'referredBy',
  'departmentCode',
  'primaryDoctorId',
  'status',
];

// Demographic/contact fields only — a patient cannot rewrite their own
// name/DOB/gender/passport (identity fields) or any staff-owned field
// (referredBy, departmentCode, primaryDoctorId, status).
const SELF_EDITABLE_FIELDS = [
  'phone',
  'whatsapp',
  'email',
  'address',
  'emergencyContact',
  'nationality',
  'country',
  'preferredLanguage',
];

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export const listPatients = async (actor, { q, status, department, page = 1, limit = 20 }) => {
  if (actor.role === 'patient') {
    const own = actor.patientId ? await Patient.findById(actor.patientId) : null;
    return { items: own ? [projectPatient(own, actor)] : [], page: 1, limit: 1, total: own ? 1 : 0 };
  }

  const filter = {};
  if (status) filter.status = status;
  if (department) filter.departmentCode = department;
  if (q) {
    const safe = escapeRegex(q.trim());
    const regex = new RegExp(safe, 'i');
    filter.$or = [{ mrn: regex }, { name: regex }, { phone: regex }, { passportId: regex }];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Patient.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Patient.countDocuments(filter),
  ]);

  return { items: items.map((p) => projectPatient(p, actor)), page, limit, total };
};

export const searchPatients = async (actor, { q, limit = 20 }) => {
  if (actor.role === 'patient') {
    throw new ApiError(403, 'Not available for patient accounts');
  }

  const safe = escapeRegex(q.trim());
  const regex = new RegExp(safe, 'i');
  const items = await Patient.find({
    $or: [{ mrn: regex }, { name: regex }, { phone: regex }, { passportId: regex }],
  })
    .sort({ createdAt: -1 })
    .limit(limit);

  return { items: items.map((p) => projectPatient(p, actor)) };
};

export const getPatientById = async (actor, id) => {
  const patient = await Patient.findById(id);
  if (!patient) {
    throw new ApiError(404, 'Patient not found');
  }
  assertCanAccessPatient(actor, patient);
  return projectPatient(patient, actor);
};

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export const createPatient = async (payload, actor) => {
  const { force, ...fields } = payload;

  if (!force) {
    const duplicate = await findDuplicateCandidate(fields);
    if (duplicate) {
      throw new ApiError(409, 'A matching patient record already exists', undefined, {
        candidate: projectPatient(duplicate, actor),
      });
    }
  }

  const mrn = await generateMrn();

  const patient = await Patient.create({
    ...fields,
    mrn,
    registrationChannel: 'Reception',
    createdBy: actor.id,
  });

  auditLog('CREATE_PATIENT', {  actorId: actor.id, patientId: String(patient._id), mrn  });

  return projectPatient(patient, actor);
};

export const updatePatient = async (actor, id, updates) => {
  const patient = await Patient.findById(id);
  if (!patient) {
    throw new ApiError(404, 'Patient not found');
  }
  assertCanAccessPatient(actor, patient);

  const allowedFields = actor.role === 'patient' ? SELF_EDITABLE_FIELDS : STAFF_EDITABLE_FIELDS;
  const disallowed = Object.keys(updates).filter((key) => !allowedFields.includes(key));
  if (disallowed.length > 0) {
    throw new ApiError(403, `You are not allowed to edit these fields: ${disallowed.join(', ')}`);
  }

  Object.assign(patient, updates);
  if (actor.role !== 'patient') {
    patient.updatedBy = actor.id;
  }
  await patient.save();

  auditLog('UPDATE_PATIENT', {  actorId: actor.id, patientId: id, updates: Object.keys(updates)  });

  return projectPatient(patient, actor);
};

// ---------------------------------------------------------------------------
// Self-registration / account linking (used by authService's public routes)
// ---------------------------------------------------------------------------

export const registerPatientWithAccount = async ({ patientForm, accountForm, createNewAnyway }) => {
  if (!createNewAnyway) {
    const duplicate = await findDuplicateCandidate(patientForm);
    if (duplicate) {
      return {
        status: 'duplicate',
        candidate: {
          mrn: duplicate.mrn,
          name: duplicate.name,
          phone: duplicate.phone,
          email: duplicate.email,
        },
      };
    }
  }

  const mrn = await generateMrn();
  const patient = await Patient.create({
    ...patientForm,
    mrn,
    registrationChannel: 'Self',
  });

  const passwordHash = await hashPassword(accountForm.password);
  const user = await User.create({
    name: patientForm.name,
    email: patientForm.email,
    phone: patientForm.phone,
    role: 'patient',
    patientId: patient._id,
    passwordHash,
  });

  patient.userId = user._id;
  await patient.save();

  auditLog('CREATE_PATIENT', {  patientId: String(patient._id), mrn  });
  auditLog('PATIENT_ACCOUNT_CREATED', {  patientId: String(patient._id), userId: String(user._id)  });

  return {
    status: 'created',
    patient: patient.toJSON(),
    user: user.toJSON(),
  };
};

export const linkPatientAccount = async ({ patientId, accountForm }) => {
  const patient = await Patient.findById(patientId);
  if (!patient) {
    // Generic — do not confirm/deny MRN existence to an unauthenticated caller.
    throw new ApiError(404, 'Patient not found');
  }

  if (patient.userId) {
    throw new ApiError(409, 'This patient already has a linked account');
  }

  const emailMatches = accountForm.email && patient.email && accountForm.email === patient.email;
  const phoneMatches =
    accountForm.phone && patient.phoneNormalized && normalizePhone(accountForm.phone) === patient.phoneNormalized;

  if (!emailMatches && !phoneMatches) {
    // Generic — doesn't reveal which field was wrong, or whether the
    // record has an email/phone on file at all.
    throw new ApiError(403, 'Could not verify ownership of this patient record');
  }

  const passwordHash = await hashPassword(accountForm.password);
  const user = await User.create({
    name: patient.name,
    email: accountForm.email || patient.email,
    phone: accountForm.phone || patient.phone,
    role: 'patient',
    patientId: patient._id,
    passwordHash,
  });

  patient.userId = user._id;
  await patient.save();

  auditLog('PATIENT_ACCOUNT_CREATED', {  patientId: String(patient._id), userId: String(user._id)  });

  return { patient: patient.toJSON(), user: user.toJSON() };
};
