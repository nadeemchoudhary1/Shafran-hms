import { Task } from '../models/Task.js';
import { User } from '../models/User.js';
import { Notification } from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';
import { nextSequence } from '../utils/nextSequence.js';
import * as notificationService from './notificationService.js';
import { isValidStatusTransition, isOverdue, isDueSoon } from '../config/taskStatus.js';

// Never log title/description/comment content — only ids and action
// metadata, matching every other module's audit convention.

/**
 * "My Tasks" row-level scoping (§9): a non-admin only ever sees tasks
 * assigned to them or created by them — never another worker's tasks,
 * even by guessing an id (§9/§22 IDOR protection). Admin sees everything,
 * matching `tasks.view` being unscoped in the admin role's full
 * permission set. This is the one and only access-control gate; there is
 * no separate `tasks.view_all` permission — admin's existing full
 * permission set already implies it.
 */
const assertCanAccessTask = (actor, task) => {
  if (actor.role === 'admin') return;
  const isAssignee = task.assignedTo && String(task.assignedTo) === actor.id;
  const isCreator = String(task.assignedBy) === actor.id;
  if (!isAssignee && !isCreator) {
    throw new ApiError(404, 'Task not found');
  }
};

const assertUserExists = async (userId) => {
  const user = await User.findOne({ _id: userId, isActive: true });
  if (!user) throw new ApiError(400, 'Referenced user does not exist or is inactive');
  return user;
};

const withOverdue = (task) => {
  const obj = task.toJSON ? task.toJSON() : task;
  return { ...obj, isOverdue: isOverdue(task), isDueSoon: isDueSoon(task) };
};

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export const listTasks = async (
  actor,
  { assignedTo, department, status, priority, taskType, unassigned, overdue, dateFrom, dateTo, page = 1, limit = 20 },
) => {
  const filter = {};

  if (actor.role !== 'admin') {
    // Row-level scoping overrides any assignedTo filter the caller sent —
    // a non-admin can never widen this to see someone else's tasks.
    filter.$or = [{ assignedTo: actor.id }, { assignedBy: actor.id }];
  } else if (assignedTo) {
    filter.assignedTo = assignedTo;
  }

  if (unassigned) filter.assignedTo = { $exists: false };
  if (department) filter.department = department;
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (taskType) filter.taskType = taskType;
  if (dateFrom || dateTo) {
    filter.createdAt = {};
    if (dateFrom) filter.createdAt.$gte = new Date(`${dateFrom}T00:00:00.000Z`);
    if (dateTo) filter.createdAt.$lte = new Date(`${dateTo}T23:59:59.999Z`);
  }
  if (overdue) {
    filter.dueAt = { $lt: new Date() };
    filter.status = { $nin: ['COMPLETED', 'CANCELLED'] };
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Task.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Task.countDocuments(filter),
  ]);
  return { items: items.map(withOverdue), page, limit, total };
};

export const listMyTasks = async (actor, { status, priority, overdue, page = 1, limit = 20 }) => {
  const filter = { assignedTo: actor.id };
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (overdue) {
    filter.dueAt = { $lt: new Date() };
    filter.status = { $nin: ['COMPLETED', 'CANCELLED'] };
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Task.find(filter).sort({ dueAt: 1, createdAt: -1 }).skip(skip).limit(limit),
    Task.countDocuments(filter),
  ]);
  return { items: items.map(withOverdue), page, limit, total };
};

export const getTaskById = async (actor, id) => {
  const task = await Task.findById(id);
  if (!task) throw new ApiError(404, 'Task not found');
  assertCanAccessTask(actor, task);
  return withOverdue(task);
};

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export const createTask = async (payload, actor) => {
  if (payload.assignedTo) {
    await assertUserExists(payload.assignedTo);
  }

  const year = new Date().getFullYear();
  const seq = await nextSequence(`task-no-${year}`);
  const taskNumber = `TASK-${year}-${String(seq).padStart(6, '0')}`;

  const task = await Task.create({
    taskNumber,
    title: payload.title,
    description: payload.description,
    taskType: payload.taskType,
    priority: payload.priority,
    assignedTo: payload.assignedTo || undefined,
    assignedBy: actor.id,
    department: payload.department,
    dueAt: payload.dueAt,
    relatedEntityType: payload.relatedEntityType,
    relatedEntityId: payload.relatedEntityId,
    patientId: payload.patientId,
    visitId: payload.visitId,
    appointmentId: payload.appointmentId,
    status: 'PENDING',
    createdBy: actor.id,
  });

  if (task.assignedTo) {
    await notificationService.createNotification({
      recipientId: task.assignedTo,
      type: 'TASK_ASSIGNED',
      title: 'New task assigned',
      message: `You have been assigned: ${task.title}`,
      priority: task.priority,
      relatedEntityType: 'OTHER',
      taskId: task._id,
    });
  }

  auditLog('CREATE_TASK', { actorId: actor.id, taskId: String(task._id) });
  return withOverdue(task);
};

export const updateTask = async (actor, id, updates) => {
  const task = await Task.findById(id);
  if (!task) throw new ApiError(404, 'Task not found');
  if (['COMPLETED', 'CANCELLED'].includes(task.status)) {
    throw new ApiError(409, `Cannot edit a task with status ${task.status}`);
  }

  Object.assign(task, updates, { updatedBy: actor.id });
  await task.save();
  auditLog('UPDATE_TASK', { actorId: actor.id, taskId: id, fields: Object.keys(updates) });
  return withOverdue(task);
};

const notifyAssignment = async (task, type, title) => {
  if (!task.assignedTo) return;
  await notificationService.createNotification({
    recipientId: task.assignedTo,
    type,
    title,
    message: `${title}: ${task.title}`,
    priority: task.priority,
    relatedEntityType: 'OTHER',
    taskId: task._id,
  });
};

export const assignTask = async (actor, id, assignedTo) => {
  const task = await Task.findById(id);
  if (!task) throw new ApiError(404, 'Task not found');
  if (['COMPLETED', 'CANCELLED'].includes(task.status)) {
    throw new ApiError(409, `Cannot assign a task with status ${task.status}`);
  }
  await assertUserExists(assignedTo);

  const isReassignment = !!task.assignedTo;
  task.assignedTo = assignedTo;
  task.updatedBy = actor.id;
  await task.save();

  await notifyAssignment(task, isReassignment ? 'TASK_REASSIGNED' : 'TASK_ASSIGNED', isReassignment ? 'Task reassigned' : 'New task assigned');

  auditLog(isReassignment ? 'REASSIGN_TASK' : 'ASSIGN_TASK', { actorId: actor.id, taskId: id, assignedTo });
  return withOverdue(task);
};

export const startTask = async (actor, id) => {
  const task = await Task.findById(id);
  if (!task) throw new ApiError(404, 'Task not found');
  assertCanAccessTask(actor, task);
  if (!isValidStatusTransition(task.status, 'IN_PROGRESS')) {
    throw new ApiError(409, `Cannot start a task with status ${task.status}`);
  }

  const updated = await Task.findOneAndUpdate(
    { _id: id, status: 'PENDING' },
    { $set: { status: 'IN_PROGRESS', startedAt: new Date(), updatedBy: actor.id } },
    { new: true },
  );
  if (!updated) throw new ApiError(409, 'Task status changed concurrently — reload and retry');

  auditLog('START_TASK', { actorId: actor.id, taskId: id });
  return withOverdue(updated);
};

export const completeTask = async (actor, id, completionNote) => {
  const task = await Task.findById(id);
  if (!task) throw new ApiError(404, 'Task not found');
  assertCanAccessTask(actor, task);
  if (!isValidStatusTransition(task.status, 'COMPLETED')) {
    throw new ApiError(409, `Cannot complete a task with status ${task.status}`);
  }

  const updated = await Task.findOneAndUpdate(
    { _id: id, status: 'IN_PROGRESS' },
    { $set: { status: 'COMPLETED', completedAt: new Date(), completionNote, updatedBy: actor.id } },
    { new: true },
  );
  if (!updated) throw new ApiError(409, 'Task status changed concurrently — reload and retry');

  if (String(updated.assignedBy) !== actor.id) {
    await notificationService.createNotification({
      recipientId: updated.assignedBy,
      type: 'TASK_COMPLETED',
      title: 'Task completed',
      message: `Completed: ${updated.title}`,
      priority: updated.priority,
      relatedEntityType: 'OTHER',
      taskId: updated._id,
    });
  }

  auditLog('COMPLETE_TASK', { actorId: actor.id, taskId: id });
  return withOverdue(updated);
};

/**
 * Cancellation is grouped with assign/reassign/priority/due-date as an
 * assigner-level action (§8: "Support: assign, reassign, change
 * priority, change due date, cancel"), not a worker's own-task action —
 * gated by `tasks.assign` rather than `tasks.updateStatus` so a worker
 * can't cancel their way out of assigned work.
 */
export const cancelTask = async (actor, id, cancellationReason) => {
  const task = await Task.findById(id);
  if (!task) throw new ApiError(404, 'Task not found');
  if (!isValidStatusTransition(task.status, 'CANCELLED')) {
    throw new ApiError(409, `Cannot cancel a task with status ${task.status}`);
  }

  const updated = await Task.findOneAndUpdate(
    { _id: id, status: task.status },
    { $set: { status: 'CANCELLED', cancelledAt: new Date(), cancellationReason, updatedBy: actor.id } },
    { new: true },
  );
  if (!updated) throw new ApiError(409, 'Task status changed concurrently — reload and retry');

  if (updated.assignedTo && String(updated.assignedTo) !== actor.id) {
    await notifyAssignment(updated, 'TASK_CANCELLED', 'Task cancelled');
  }

  auditLog('CANCEL_TASK', { actorId: actor.id, taskId: id });
  return withOverdue(updated);
};

export const addComment = async (actor, id, comment) => {
  const task = await Task.findById(id);
  if (!task) throw new ApiError(404, 'Task not found');
  assertCanAccessTask(actor, task);

  task.comments.push({ authorId: actor.id, comment, createdAt: new Date() });
  await task.save();

  auditLog('ADD_TASK_COMMENT', { actorId: actor.id, taskId: id });
  return withOverdue(task);
};

// ---------------------------------------------------------------------------
// Summary / dashboard
// ---------------------------------------------------------------------------

const summarize = async (filter) => {
  const [byStatus, urgentCount, overdueCount, dueSoonCount] = await Promise.all([
    Task.aggregate([{ $match: filter }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Task.countDocuments({ ...filter, priority: 'URGENT', status: { $nin: ['COMPLETED', 'CANCELLED'] } }),
    Task.countDocuments({ ...filter, dueAt: { $lt: new Date() }, status: { $nin: ['COMPLETED', 'CANCELLED'] } }),
    Task.countDocuments({
      ...filter,
      dueAt: { $gte: new Date(), $lte: new Date(Date.now() + 24 * 60 * 60 * 1000) },
      status: { $nin: ['COMPLETED', 'CANCELLED'] },
    }),
  ]);
  const statusCounts = Object.fromEntries(byStatus.map((s) => [s._id, s.count]));
  const total = await Task.countDocuments(filter);

  return {
    total,
    pending: statusCounts.PENDING || 0,
    inProgress: statusCounts.IN_PROGRESS || 0,
    completed: statusCounts.COMPLETED || 0,
    urgent: urgentCount,
    overdue: overdueCount,
    dueSoon: dueSoonCount,
  };
};

export const getTaskSummary = async () => summarize({});

export const getMySummary = async (actor) => summarize({ assignedTo: actor.id });

export const getAdminSummary = async () => {
  const base = await summarize({});
  const unassigned = await Task.countDocuments({ assignedTo: { $exists: false }, status: { $nin: ['COMPLETED', 'CANCELLED'] } });
  return { ...base, unassigned };
};

// ---------------------------------------------------------------------------
// Due-soon / overdue notification generation (§14/§15). No scheduler
// exists in this codebase — this is the "clean service/function
// boundary" the task brief explicitly asks for instead, invoked
// on-demand via a dedicated admin endpoint today so a future cron/queue
// can call it without any Task-model changes. See backend/README.md
// "Deviations".
// ---------------------------------------------------------------------------

export const runDueSoonAndOverdueCheck = async (actor) => {
  const now = new Date();
  const openTasks = await Task.find({
    status: { $nin: ['COMPLETED', 'CANCELLED'] },
    assignedTo: { $exists: true },
    dueAt: { $exists: true },
  });

  let dueSoonCount = 0;
  let overdueCount = 0;

  for (const task of openTasks) {
    const type = isOverdue(task, now) ? 'TASK_OVERDUE' : isDueSoon(task, now) ? 'TASK_DUE_SOON' : null;
    if (!type) continue;

    // Dedup: one notification of this type per task is enough — a
    // repeated run of this check (its whole reason for existing, absent
    // a scheduler) must not spam the same overdue/due-soon task every
    // time it's invoked. See §14 "do not create duplicate notifications
    // unnecessarily".
    const alreadyNotified = await Notification.exists({ taskId: task._id, type });
    if (alreadyNotified) continue;

    await notificationService.createNotification({
      recipientId: task.assignedTo,
      type,
      title: type === 'TASK_OVERDUE' ? 'Task overdue' : 'Task due soon',
      message: `${type === 'TASK_OVERDUE' ? 'Overdue' : 'Due soon'}: ${task.title}`,
      priority: task.priority,
      relatedEntityType: 'OTHER',
      taskId: task._id,
    });
    if (type === 'TASK_OVERDUE') overdueCount += 1;
    else dueSoonCount += 1;
  }

  auditLog('RUN_TASK_DUE_CHECK', { actorId: actor.id, dueSoonCount, overdueCount, scanned: openTasks.length });
  return { scanned: openTasks.length, dueSoonCount, overdueCount };
};
