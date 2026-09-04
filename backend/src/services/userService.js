import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { ApiError } from '../utils/ApiError.js';
import { hashPassword, generateTempPassword } from '../utils/password.js';
import { computeEffectivePermissions, isProtectedPermissionKey } from '../utils/permissions.js';
import { revokeAllUserTokens } from './authService.js';
import { auditLog } from '../utils/auditLog.js';

const withEffectivePermissions = async (user) => {
  const role = await Role.findOne({ key: user.role });
  const permissions = computeEffectivePermissions(role?.defaultPermissions, user.permissionOverrides);
  const plain = user.toJSON ? user.toJSON() : user;
  return { ...plain, effectivePermissions: permissions };
};

// A disable/role-change that would leave zero active admins is refused —
// prevents both accidental and malicious admin lockout (§14).
const assertNotLastActiveAdmin = async (user, actionDescription) => {
  if (user.role !== 'admin' || !user.isActive) return;
  const otherActiveAdmins = await User.countDocuments({
    role: 'admin',
    isActive: true,
    _id: { $ne: user._id },
  });
  if (otherActiveAdmins === 0) {
    throw new ApiError(409, `Cannot ${actionDescription} — this is the last active administrator account`);
  }
};

export const listUsers = async ({ q, role, department, designation, status, page = 1, limit = 20 }) => {
  const filter = {};
  if (role) filter.role = role;
  if (department) filter.department = department;
  if (designation) filter.designation = designation;
  if (status === 'active') filter.isActive = true;
  if (status === 'inactive') filter.isActive = false;
  if (q) {
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
    ];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  return { items: items.map((u) => u.toJSON()), page, limit, total };
};

export const getUserById = async (id) => {
  const user = await User.findById(id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  return withEffectivePermissions(user);
};

const deriveInitials = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

export const createUser = async (payload, actor) => {
  // Defense in depth: the only role whose default permissions include
  // users.create is admin (it's a protected/🔒 permission, so it can't be
  // granted to anyone else via overrides either) — but a caller creating an
  // admin account is significant enough to double-check explicitly here.
  if (payload.role === 'admin' && actor.role !== 'admin') {
    throw new ApiError(403, 'Only an administrator can create another administrator account');
  }

  if (payload.email) {
    const existing = await User.findOne({ email: payload.email });
    if (existing) {
      throw new ApiError(409, 'A user with this email already exists');
    }
  }
  if (payload.phone) {
    const existing = await User.findOne({ phone: payload.phone });
    if (existing) {
      throw new ApiError(409, 'A user with this phone number already exists');
    }
  }

  const passwordHash = await hashPassword(payload.tempPassword);

  const user = await User.create({
    name: payload.name,
    email: payload.email,
    phone: payload.phone,
    role: payload.role,
    department: payload.department,
    designation: payload.designation,
    passwordHash,
    initials: deriveInitials(payload.name),
    forcePasswordChange: true,
    createdBy: actor.id,
  });

  auditLog('CREATE_USER', { actorId: actor.id, targetUserId: String(user._id), role: user.role });

  return withEffectivePermissions(user);
};

export const updateUser = async (id, updates, actor) => {
  const user = await User.findById(id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  Object.assign(user, updates);
  user.updatedBy = actor.id;
  await user.save();

  auditLog('UPDATE_USER', { actorId: actor.id, targetUserId: id, updates: Object.keys(updates) });

  return withEffectivePermissions(user);
};

export const updateUserStatus = async (id, isActive, actor) => {
  if (id === actor.id) {
    throw new ApiError(400, 'You cannot change your own account status');
  }

  const user = await User.findById(id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  if (!isActive) {
    await assertNotLastActiveAdmin(user, 'disable this account');
  }

  user.isActive = isActive;
  user.updatedBy = actor.id;
  await user.save();

  if (!isActive) {
    await revokeAllUserTokens(user._id);
  }

  auditLog(isActive ? 'ENABLE_USER' : 'DISABLE_USER', { actorId: actor.id, targetUserId: id, isActive });

  return withEffectivePermissions(user);
};

export const updateUserRole = async (id, role, actor) => {
  if (id === actor.id) {
    throw new ApiError(400, 'You cannot change your own role');
  }

  const user = await User.findById(id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  if (role !== 'admin') {
    await assertNotLastActiveAdmin(user, 'change this account\'s role');
  }

  const previousRole = user.role;
  user.role = role;
  user.updatedBy = actor.id;

  // Demoting away from admin drops any protected (users.*/permissions.*)
  // overrides that would otherwise linger as leftover grants.
  if (previousRole === 'admin' && role !== 'admin') {
    user.permissionOverrides.add = user.permissionOverrides.add.filter(
      (key) => !isProtectedPermissionKey(key),
    );
  }

  await user.save();

  auditLog('CHANGE_USER_ROLE', { actorId: actor.id, targetUserId: id, previousRole, role });

  return withEffectivePermissions(user);
};

export const updateUserPermissions = async (id, { add = [], remove = [] }, actor) => {
  if (id === actor.id) {
    throw new ApiError(400, 'You cannot change your own permissions');
  }

  const user = await User.findById(id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const blockedAdds = add.filter((key) => isProtectedPermissionKey(key) && user.role !== 'admin');
  if (blockedAdds.length > 0) {
    throw new ApiError(
      403,
      `The following permissions can only be granted to an admin role: ${blockedAdds.join(', ')}`,
    );
  }

  // users.*/permissions.* are not eligible for permissionOverrides at all
  // (AUTHORIZATION-MATRIX.md §5) — an admin already has them via role
  // defaults, so removing them via an override would only create a
  // crippled admin account, never a legitimate state.
  const blockedRemoves = remove.filter(isProtectedPermissionKey);
  if (blockedRemoves.length > 0) {
    throw new ApiError(
      403,
      `The following permissions cannot be removed via an override: ${blockedRemoves.join(', ')}`,
    );
  }

  const addSet = new Set([...user.permissionOverrides.add, ...add]);
  for (const key of remove) addSet.delete(key);
  const removeSet = new Set([...user.permissionOverrides.remove, ...remove]);
  for (const key of add) removeSet.delete(key);

  user.permissionOverrides.add = Array.from(addSet);
  user.permissionOverrides.remove = Array.from(removeSet);
  user.updatedBy = actor.id;
  await user.save();

  auditLog('CHANGE_USER_PERMISSION', { actorId: actor.id, targetUserId: id, add, remove });

  return withEffectivePermissions(user);
};

/** Clears every override, returning the user to plain role-default permissions (§11). */
export const resetUserPermissions = async (id, actor) => {
  if (id === actor.id) {
    throw new ApiError(400, 'You cannot change your own permissions');
  }

  const user = await User.findById(id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  user.permissionOverrides.add = [];
  user.permissionOverrides.remove = [];
  user.updatedBy = actor.id;
  await user.save();

  auditLog('RESET_USER_PERMISSIONS', { actorId: actor.id, targetUserId: id });

  return withEffectivePermissions(user);
};

export const resetUserCredentials = async (id, actor) => {
  const user = await User.findById(id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const tempPassword = generateTempPassword();
  user.passwordHash = await hashPassword(tempPassword);
  user.forcePasswordChange = true;
  user.updatedBy = actor.id;
  await user.save();

  await revokeAllUserTokens(user._id);

  auditLog('RESET_USER_CREDENTIALS', { actorId: actor.id, targetUserId: id });

  // Returned once, in the response body only — never persisted in plaintext
  // and never logged.
  return { tempPassword };
};
