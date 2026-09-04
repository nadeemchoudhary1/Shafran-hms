import mongoose from 'mongoose';
import { TASK_STATUSES, TASK_PRIORITIES, TASK_TYPES, RELATED_ENTITY_TYPES } from '../config/taskStatus.js';

// Append-only — a comment is only ever pushed, never edited/removed, per
// §11's "do not allow users to silently overwrite previous comments".
const taskCommentSchema = new mongoose.Schema(
  {
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    comment: { type: String, required: true, trim: true, maxlength: 1000 },
    createdAt: { type: Date, required: true },
  },
  { _id: false },
);

const taskSchema = new mongoose.Schema(
  {
    taskNumber: { type: String, required: true, unique: true },

    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 2000 },
    taskType: { type: String, enum: TASK_TYPES, default: 'GENERAL', index: true },
    priority: { type: String, enum: TASK_PRIORITIES, default: 'MEDIUM', index: true },
    status: { type: String, enum: TASK_STATUSES, default: 'PENDING', index: true },

    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    department: { type: String, trim: true, maxlength: 120, index: true },

    dueAt: { type: Date, index: true },
    startedAt: { type: Date },
    completedAt: { type: Date },
    cancelledAt: { type: Date },
    completionNote: { type: String, trim: true, maxlength: 1000 },
    cancellationReason: { type: String, trim: true, maxlength: 500 },

    // A related entity is a pointer for filtering/navigation only — it
    // never grants access to that entity. Every referenced resource
    // still enforces its own module's authorization rules independently
    // (§12/§21). No `ref` on relatedEntityId since relatedEntityType
    // decides which collection it points into.
    relatedEntityType: { type: String, enum: RELATED_ENTITY_TYPES },
    relatedEntityId: { type: mongoose.Schema.Types.ObjectId },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', index: true },
    visitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit' },
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },

    comments: { type: [taskCommentSchema], default: [] },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

taskSchema.index({ assignedTo: 1, status: 1 });
taskSchema.index({ createdAt: -1 });

export const Task = mongoose.model('Task', taskSchema);
