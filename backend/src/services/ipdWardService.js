import { Ward } from '../models/Ward.js';
import { Room } from '../models/Room.js';
import { Bed } from '../models/Bed.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';


// ---------------------------------------------------------------------------
// Wards
// ---------------------------------------------------------------------------

export const listWards = async ({ isActive, wardType, page = 1, limit = 50 }) => {
  const filter = {};
  if (isActive !== undefined) filter.isActive = isActive;
  if (wardType) filter.wardType = wardType;

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Ward.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
    Ward.countDocuments(filter),
  ]);
  return { items, page, limit, total };
};

export const getWardById = async (id) => {
  const ward = await Ward.findById(id);
  if (!ward) throw new ApiError(404, 'Ward not found');
  return ward;
};

export const createWard = async (payload, actor) => {
  const ward = await Ward.create({ ...payload, createdBy: actor.id });
  auditLog('CREATE_WARD', { actorId: actor.id, wardId: String(ward._id) });
  return ward;
};

export const updateWard = async (id, updates, actor) => {
  const ward = await Ward.findById(id);
  if (!ward) throw new ApiError(404, 'Ward not found');
  Object.assign(ward, updates, { updatedBy: actor.id });
  await ward.save();
  auditLog('UPDATE_WARD', { actorId: actor.id, wardId: id, fields: Object.keys(updates) });
  return ward;
};

// ---------------------------------------------------------------------------
// Rooms
// ---------------------------------------------------------------------------

export const listRooms = async ({ wardId, isActive, page = 1, limit = 100 }) => {
  const filter = {};
  if (wardId) filter.wardId = wardId;
  if (isActive !== undefined) filter.isActive = isActive;

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Room.find(filter).sort({ roomNumber: 1 }).skip(skip).limit(limit),
    Room.countDocuments(filter),
  ]);
  return { items, page, limit, total };
};

export const getRoomById = async (id) => {
  const room = await Room.findById(id);
  if (!room) throw new ApiError(404, 'Room not found');
  return room;
};

export const createRoom = async (payload, actor) => {
  const ward = await Ward.findById(payload.wardId);
  if (!ward || !ward.isActive) {
    throw new ApiError(400, 'Referenced ward does not exist or is inactive');
  }
  const room = await Room.create({ ...payload, createdBy: actor.id });
  auditLog('CREATE_ROOM', { actorId: actor.id, roomId: String(room._id), wardId: payload.wardId });
  return room;
};

export const updateRoom = async (id, updates, actor) => {
  const room = await Room.findById(id);
  if (!room) throw new ApiError(404, 'Room not found');
  if (updates.wardId) {
    const ward = await Ward.findById(updates.wardId);
    if (!ward || !ward.isActive) {
      throw new ApiError(400, 'Referenced ward does not exist or is inactive');
    }
  }
  Object.assign(room, updates, { updatedBy: actor.id });
  await room.save();
  auditLog('UPDATE_ROOM', { actorId: actor.id, roomId: id, fields: Object.keys(updates) });
  return room;
};

// ---------------------------------------------------------------------------
// Beds
// ---------------------------------------------------------------------------

export const listBeds = async ({ wardId, roomId, status, isActive, page = 1, limit = 200 }) => {
  const filter = {};
  if (wardId) filter.wardId = wardId;
  if (roomId) filter.roomId = roomId;
  if (status) filter.status = status;
  if (isActive !== undefined) filter.isActive = isActive;

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Bed.find(filter).sort({ bedNumber: 1 }).skip(skip).limit(limit),
    Bed.countDocuments(filter),
  ]);
  return { items, page, limit, total };
};

export const getBedById = async (id) => {
  const bed = await Bed.findById(id);
  if (!bed) throw new ApiError(404, 'Bed not found');
  return bed;
};

export const createBed = async (payload, actor) => {
  const room = await Room.findById(payload.roomId);
  if (!room || !room.isActive) {
    throw new ApiError(400, 'Referenced room does not exist or is inactive');
  }
  if (String(room.wardId) !== payload.wardId) {
    throw new ApiError(400, 'wardId does not match the referenced room\'s ward');
  }
  const bed = await Bed.create({ ...payload, createdBy: actor.id });
  auditLog('CREATE_BED', { actorId: actor.id, bedId: String(bed._id), roomId: payload.roomId });
  return bed;
};

export const updateBed = async (id, updates, actor) => {
  const bed = await Bed.findById(id);
  if (!bed) throw new ApiError(404, 'Bed not found');
  // Manual status edits (e.g. Maintenance) are only allowed while the bed
  // isn't currently occupied by an admission — occupancy/release is owned
  // exclusively by the admission/bed-assignment/transfer/discharge flows.
  if (updates.status && bed.status === 'Occupied') {
    throw new ApiError(409, 'Cannot manually change status of an occupied bed — release it via discharge/transfer first');
  }
  Object.assign(bed, updates, { updatedBy: actor.id });
  await bed.save();
  auditLog('UPDATE_BED', { actorId: actor.id, bedId: id, fields: Object.keys(updates) });
  return bed;
};
