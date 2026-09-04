// Task lifecycle. No permanent OVERDUE status is stored — per the Step 12
// task brief's explicit instruction, "overdue" is always computed live
// from `status`/`dueAt` (see `isOverdue()` below), never a fifth enum
// value that could drift out of sync with the task's real status.
export const TASK_STATUSES = ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];

// Reached only via their own dedicated endpoint (/start, /complete,
// /cancel), each of which also stamps the matching server-side
// timestamp (startedAt/completedAt/cancelledAt) — no generic PATCH
// /status endpoint exists, same "dedicated endpoint owns its side
// effects" precedent as every prior step's status-workflow config.
export const STATUS_TRANSITIONS = {
  PENDING: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

export const isValidStatusTransition = (from, to) =>
  Array.isArray(STATUS_TRANSITIONS[from]) && STATUS_TRANSITIONS[from].includes(to);

export const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export const TASK_TYPES = [
  'GENERAL',
  'PATIENT_FOLLOWUP',
  'DOCUMENT_VERIFICATION',
  'LAB_FOLLOWUP',
  'RADIOLOGY_FOLLOWUP',
  'PHARMACY',
  'BILLING',
  'INVENTORY',
  'IPD',
  'OPD',
  'ADMINISTRATIVE',
  'OTHER',
];

export const RELATED_ENTITY_TYPES = [
  'PATIENT',
  'VISIT',
  'APPOINTMENT',
  'LAB_ORDER',
  'RADIOLOGY_REQUEST',
  'PRESCRIPTION',
  'BILL',
  'INVENTORY_ITEM',
  'IPD_ADMISSION',
  'OTHER',
];

// A task is overdue when it still has work left to do and its due date
// has passed — never true for a COMPLETED/CANCELLED task, and never a
// stored value (recomputed on every read).
export const isOverdue = (task, now = new Date()) =>
  !!task.dueAt && task.dueAt < now && !['COMPLETED', 'CANCELLED'].includes(task.status);

// A task is "due soon" when it's still open and its due date falls
// within this window from now (and hasn't already passed — that's
// overdue, a distinct bucket).
export const DUE_SOON_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours

export const isDueSoon = (task, now = new Date()) => {
  if (!task.dueAt || ['COMPLETED', 'CANCELLED'].includes(task.status)) return false;
  const diff = task.dueAt.getTime() - now.getTime();
  return diff >= 0 && diff <= DUE_SOON_WINDOW_MS;
};

export const NOTIFICATION_TYPES = [
  'TASK_ASSIGNED',
  'TASK_REASSIGNED',
  'TASK_DUE_SOON',
  'TASK_OVERDUE',
  'TASK_COMPLETED',
  'TASK_CANCELLED',
  'OTHER',
];
