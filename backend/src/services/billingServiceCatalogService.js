import { BillingServiceCatalog } from '../models/BillingServiceCatalog.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';


export const listServices = async ({ category, isActive, q, page = 1, limit = 50 }) => {
  const filter = {};
  if (category) filter.category = category;
  if (isActive !== undefined) filter.isActive = isActive;
  if (q) filter.name = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    BillingServiceCatalog.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
    BillingServiceCatalog.countDocuments(filter),
  ]);
  return { items, page, limit, total };
};

export const getServiceById = async (id) => {
  const service = await BillingServiceCatalog.findById(id);
  if (!service) throw new ApiError(404, 'Billing service not found');
  return service;
};

export const createService = async (payload, actor) => {
  const service = await BillingServiceCatalog.create({ ...payload, createdBy: actor.id });
  auditLog('CREATE_BILLING_SERVICE', { actorId: actor.id, serviceId: String(service._id) });
  return service;
};

export const updateService = async (id, updates, actor) => {
  const service = await BillingServiceCatalog.findById(id);
  if (!service) throw new ApiError(404, 'Billing service not found');
  Object.assign(service, updates, { updatedBy: actor.id });
  await service.save();
  auditLog('UPDATE_BILLING_SERVICE', { actorId: actor.id, serviceId: id, fields: Object.keys(updates) });
  return service;
};
