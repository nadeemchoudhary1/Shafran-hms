import { RadiologyStudyCatalog } from '../models/RadiologyStudyCatalog.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';

export const listStudyCatalog = async ({ q, modality, isActive, page = 1, limit = 50 }) => {
  const filter = {};
  if (modality) filter.modality = modality;
  if (isActive !== undefined) filter.isActive = isActive;
  if (q) {
    const safe = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(safe, 'i');
    filter.$or = [{ studyName: regex }, { code: regex }];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    RadiologyStudyCatalog.find(filter).sort({ studyName: 1 }).skip(skip).limit(limit),
    RadiologyStudyCatalog.countDocuments(filter),
  ]);

  return { items, page, limit, total };
};

export const getStudyCatalogById = async (id) => {
  const study = await RadiologyStudyCatalog.findById(id);
  if (!study) {
    throw new ApiError(404, 'Radiology study not found');
  }
  return study;
};

export const createStudyCatalog = async (payload, actor) => {
  if (payload.code) {
    const existing = await RadiologyStudyCatalog.findOne({ code: payload.code.toUpperCase() });
    if (existing) {
      throw new ApiError(409, 'A study with this code already exists');
    }
  }
  const study = await RadiologyStudyCatalog.create(payload);
  auditLog('CREATE_RADIOLOGY_STUDY_CATALOG_ENTRY', {  actorId: actor.id, studyId: String(study._id)  });
  return study;
};

export const updateStudyCatalog = async (id, updates, actor) => {
  const study = await RadiologyStudyCatalog.findById(id);
  if (!study) {
    throw new ApiError(404, 'Radiology study not found');
  }
  Object.assign(study, updates);
  await study.save();
  auditLog('UPDATE_RADIOLOGY_STUDY_CATALOG_ENTRY', {  actorId: actor.id, studyId: id, fields: Object.keys(updates)  });
  return study;
};
