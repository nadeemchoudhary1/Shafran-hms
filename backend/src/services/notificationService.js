import { Notification } from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';
import { auditLog } from '../utils/auditLog.js';


/**
 * Creates one notification for exactly one recipient. Internal —
 * called by taskService at the specific event points listed in §14, not
 * exposed as its own public "create notification for anyone" endpoint
 * (a notification always originates from a real system event).
 */
export const createNotification = async ({ recipientId, type, title, message, priority, relatedEntityType, relatedEntityId, taskId }) => {
  const notification = await Notification.create({
    recipientId,
    type,
    title,
    message,
    priority,
    relatedEntityType,
    relatedEntityId,
    taskId,
  });
  auditLog('CREATE_NOTIFICATION', { recipientId: String(recipientId), type, notificationId: String(notification._id) });
  return notification;
};

// ---------------------------------------------------------------------------
// Queries — always scoped to the caller's own recipientId. No admin
// bypass: "Admin must not automatically have access to another user's
// private notifications" (§16), enforced unconditionally here regardless
// of role or permission.
// ---------------------------------------------------------------------------

export const listMyNotifications = async (actor, { isRead, page = 1, limit = 20 }) => {
  const filter = { recipientId: actor.id };
  if (isRead !== undefined) filter.isRead = isRead;

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
  ]);
  return { items, page, limit, total };
};

export const getUnreadCount = async (actor) => Notification.countDocuments({ recipientId: actor.id, isRead: false });

export const markAsRead = async (actor, id) => {
  const notification = await Notification.findOne({ _id: id, recipientId: actor.id });
  if (!notification) throw new ApiError(404, 'Notification not found');

  if (!notification.isRead) {
    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();
  }

  auditLog('MARK_NOTIFICATION_READ', { actorId: actor.id, notificationId: id });
  return notification;
};

export const markAllAsRead = async (actor) => {
  const result = await Notification.updateMany(
    { recipientId: actor.id, isRead: false },
    { $set: { isRead: true, readAt: new Date() } },
  );
  auditLog('MARK_NOTIFICATION_READ', { actorId: actor.id, bulk: true, count: result.modifiedCount });
  return { modifiedCount: result.modifiedCount };
};
