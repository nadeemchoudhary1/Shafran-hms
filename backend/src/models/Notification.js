import mongoose from 'mongoose';
import { NOTIFICATION_TYPES, RELATED_ENTITY_TYPES, TASK_PRIORITIES } from '../config/taskStatus.js';

// In-app only — no SMS/WhatsApp/email/push delivery infrastructure per
// §13 ("do NOT implement ... unless an existing foundation already
// supports it"; none does).
const notificationSchema = new mongoose.Schema(
  {
    // Always server-derived from the event being notified about — never
    // accepted from a request body. See notificationService.
    recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    priority: { type: String, enum: TASK_PRIORITIES, default: 'MEDIUM' },

    relatedEntityType: { type: String, enum: RELATED_ENTITY_TYPES },
    relatedEntityId: { type: mongoose.Schema.Types.ObjectId },
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task' },

    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
  },
  { timestamps: true },
);

notificationSchema.index({ recipientId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
