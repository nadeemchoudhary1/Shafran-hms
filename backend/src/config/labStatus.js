// Laboratory order lifecycle. Extends DATABASE-SCHEMA.md §11's
// `Pending, Sample Collected, Testing, Result Entered, Verified, Cancelled`
// with `Report Ready`, per the Step 6 task brief's explicit workflow
// diagram — see backend/README.md "Deviations".
export const LAB_ORDER_STATUSES = [
  'Pending',
  'Sample Collected',
  'Testing',
  'Result Entered',
  'Verified',
  'Report Ready',
  'Cancelled',
];

// Transitions reachable through the generic PATCH /:id/status endpoint
// only. Sample Collected, Result Entered, and Verified/Report Ready are
// each reached exclusively through their own dedicated endpoint
// (/sample, /results, /verify), which also capture the data that
// transition requires — the generic endpoint deliberately cannot bypass
// that and jump straight to any of them.
export const GENERIC_STATUS_TRANSITIONS = {
  Pending: ['Cancelled'],
  'Sample Collected': ['Testing', 'Cancelled'],
  Testing: ['Cancelled'],
  'Result Entered': [],
  Verified: [],
  'Report Ready': [],
  Cancelled: [],
};

export const isValidGenericStatusTransition = (from, to) =>
  Array.isArray(GENERIC_STATUS_TRANSITIONS[from]) && GENERIC_STATUS_TRANSITIONS[from].includes(to);

export const LOCKED_LAB_ORDER_STATUSES = ['Verified', 'Report Ready'];

export const LAB_PRIORITIES = ['Routine', 'Urgent', 'STAT'];

export const ABNORMAL_FLAGS = ['Normal', 'Low', 'High', 'Abnormal'];
