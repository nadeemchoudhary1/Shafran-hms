// Prescription lifecycle. Extends DATABASE-SCHEMA.md section 13's
// `Pending, Partially Issued, Issued, Cancelled` with an explicit `Draft`
// stage and renamed `Finalized`/`Partially Dispensed`/`Dispensed` states,
// per the Step 8 task brief's explicit workflow - see backend/README.md
// "Deviations".
export const PRESCRIPTION_STATUSES = [
  'Draft',
  'Finalized',
  'Partially Dispensed',
  'Dispensed',
  'Cancelled',
];

export const LOCKED_PRESCRIPTION_STATUSES = [
  'Finalized',
  'Partially Dispensed',
  'Dispensed',
  'Cancelled',
];

export const DISPENSABLE_PRESCRIPTION_STATUSES = ['Finalized', 'Partially Dispensed'];

export const BATCH_STATUSES = ['Active', 'Inactive'];

// Signed-quantity ledger entry types - exact terminology from the task
// brief (section 10), used in place of DATABASE-SCHEMA.md's
// `Stock Added, Medicine Issued, Expired, Damaged, Returned` strings.
export const TRANSACTION_TYPES = [
  'STOCK_IN',
  'MEDICINE_ISSUE',
  'ADJUSTMENT',
  'RETURN',
  'EXPIRED',
  'DAMAGED',
];

export const INVENTORY_STOCK_STATUSES = ['Normal', 'Low Stock', 'Near Expiry', 'Expired'];
