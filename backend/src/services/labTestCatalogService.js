import { LabTestCatalog } from '../models/LabTestCatalog.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';

export const listTestCatalog = async ({ q, category, isActive, page = 1, limit = 50 }) => {
  const filter = {};
  if (category) filter.category = category;
  if (isActive !== undefined) filter.isActive = isActive;
  if (q) {
    const safe = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(safe, 'i');
    filter.$or = [{ name: regex }, { code: regex }];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    LabTestCatalog.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
    LabTestCatalog.countDocuments(filter),
  ]);

  return { items, page, limit, total };
};

export const getTestCatalogById = async (id) => {
  const test = await LabTestCatalog.findById(id);
  if (!test) {
    throw new ApiError(404, 'Lab test not found');
  }
  return test;
};

export const createTestCatalog = async (payload, actor) => {
  if (payload.code) {
    const existing = await LabTestCatalog.findOne({ code: payload.code.toUpperCase() });
    if (existing) {
      throw new ApiError(409, 'A test with this code already exists');
    }
  }
  const test = await LabTestCatalog.create(payload);
  auditLog('CREATE_LAB_TEST_CATALOG_ENTRY', {  actorId: actor.id, labTestId: String(test._id)  });
  return test;
};

export const updateTestCatalog = async (id, updates, actor) => {
  const test = await LabTestCatalog.findById(id);
  if (!test) {
    throw new ApiError(404, 'Lab test not found');
  }
  Object.assign(test, updates);
  await test.save();
  auditLog('UPDATE_LAB_TEST_CATALOG_ENTRY', {  actorId: actor.id, labTestId: id, fields: Object.keys(updates)  });
  return test;
};
