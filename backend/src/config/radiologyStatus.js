// Radiology request lifecycle. Extends DATABASE-SCHEMA.md section 12's
// `Pending, Scheduled, In Progress, Report Pending, Verified, Cancelled`
// with the richer, explicitly-named workflow from the Step 7 task brief -
// see backend/README.md "Deviations".
export const RADIOLOGY_STATUSES = [
  'Requested',
  'Scheduled',
  'Imaging Complete',
  'Report Entered',
  'File Uploaded',
  'Verified',
  'Completed',
  'Cancelled',
];

// Transitions reachable through the generic PATCH /:id/status endpoint
// only. Scheduled, Imaging Complete, Report Entered, File Uploaded, and
// Verified/Completed are each reached exclusively through their own
// dedicated endpoint (/schedule, /complete-imaging, /report, /files,
// /verify), which also capture the data that transition requires.
// Cancellation is only offered before imaging actually happens.
export const GENERIC_STATUS_TRANSITIONS = {
  Requested: ['Cancelled'],
  Scheduled: ['Cancelled'],
  'Imaging Complete': [],
  'Report Entered': [],
  'File Uploaded': [],
  Verified: [],
  Completed: [],
  Cancelled: [],
};

export const isValidGenericStatusTransition = (from, to) =>
  Array.isArray(GENERIC_STATUS_TRANSITIONS[from]) && GENERIC_STATUS_TRANSITIONS[from].includes(to);

export const LOCKED_RADIOLOGY_STATUSES = ['Verified', 'Completed'];

export const RADIOLOGY_PRIORITIES = ['Routine', 'Urgent'];

export const RADIOLOGY_MODALITIES = ['X-Ray', 'Ultrasound', 'CT', 'MRI', 'Other'];
