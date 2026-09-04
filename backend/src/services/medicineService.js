import { Medicine } from '../models/Medicine.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';
import { escapeRegex } from '../utils/regexEscape.js';

export const listMedicines = async ({ q, category, isActive, page = 1, limit = 50 }) => {
  const filter = {};
  if (category) filter.category = category;
  if (isActive !== undefined) filter.isActive = isActive;
  if (q) {
    const regex = new RegExp(escapeRegex(q.trim()), 'i');
    filter.$or = [{ name: regex }, { genericName: regex }, { brandName: regex }];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Medicine.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
    Medicine.countDocuments(filter),
  ]);

  return { items, page, limit, total };
};

export const getMedicineById = async (id) => {
  const medicine = await Medicine.findById(id);
  if (!medicine) {
    throw new ApiError(404, 'Medicine not found');
  }
  return medicine;
};

// Avoids duplicate catalog entries — the same name+strength+dosageForm
// combination should reuse the existing medicine, not spawn a lookalike.
const findDuplicateMedicine = async ({ name, strength, dosageForm }) => {
  if (!name) return null;
  const regex = new RegExp(`^${escapeRegex(name.trim())}$`, 'i');
  return Medicine.findOne({ name: regex, strength: strength || undefined, dosageForm: dosageForm || undefined });
};

export const createMedicine = async (payload, actor) => {
  const duplicate = await findDuplicateMedicine(payload);
  if (duplicate) {
    throw new ApiError(409, 'A matching medicine already exists', undefined, { candidate: duplicate });
  }

  const medicine = await Medicine.create({ ...payload, createdBy: actor.id });
  auditLog('CREATE_PHARMACY_MEDICINE', {  actorId: actor.id, medicineId: String(medicine._id)  });
  return medicine;
};

export const updateMedicine = async (id, updates, actor) => {
  const medicine = await Medicine.findById(id);
  if (!medicine) {
    throw new ApiError(404, 'Medicine not found');
  }
  Object.assign(medicine, updates);
  medicine.updatedBy = actor.id;
  await medicine.save();
  auditLog('UPDATE_PHARMACY_MEDICINE', {  actorId: actor.id, medicineId: id, fields: Object.keys(updates)  });
  return medicine;
};
