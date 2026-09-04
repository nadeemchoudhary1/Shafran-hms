// IPD admission lifecycle. Extends DATABASE-SCHEMA.md §15's
// `Admitted, Discharged, Transferred` with the richer, explicitly-named
// workflow from the Step 9 task brief - see backend/README.md
// "Deviations". Transfer is modeled as an action (a new BedAssignment),
// not a distinct admission status - the admission stays whatever it was
// (normally `Active`) across a transfer.
export const ADMISSION_STATUSES = [
  'Requested',
  'Admitted',
  'Active',
  'Discharge Requested',
  'Discharged',
  'Cancelled',
];

// Transitions reachable through the generic PATCH /:id/status endpoint
// only. Reaching `Admitted` the first time happens exclusively via
// POST /:id/bed-assignment (which also captures the bed being claimed);
// reaching `Discharged` happens exclusively via POST /:id/discharge
// (which also releases the bed) - the generic endpoint cannot skip
// straight to either.
export const GENERIC_STATUS_TRANSITIONS = {
  Requested: ['Cancelled'],
  Admitted: ['Active', 'Cancelled'],
  Active: ['Discharge Requested'],
  'Discharge Requested': ['Active', 'Cancelled'],
  Discharged: [],
  Cancelled: [],
};

export const isValidGenericStatusTransition = (from, to) =>
  Array.isArray(GENERIC_STATUS_TRANSITIONS[from]) && GENERIC_STATUS_TRANSITIONS[from].includes(to);

// An admission with an active bed assignment/discharge eligible from
// exactly these two states - matches the workflow diagram's
// "Active -> Discharge Requested -> Discharged" while still allowing a
// direct single-step discharge from Active.
export const DISCHARGEABLE_STATUSES = ['Active', 'Discharge Requested'];

export const ADMISSION_TYPES = ['Emergency', 'Elective', 'Transfer', 'Other'];

export const WARD_TYPES = ['General', 'ICU', 'Private', 'Pediatric', 'Other'];

export const BED_STATUSES = ['Available', 'Occupied', 'Reserved', 'Maintenance', 'Blocked'];

export const BED_ASSIGNMENT_STATUSES = ['Active', 'Released'];

export const NOTE_TYPES = ['General', 'Shift Handover', 'Care Plan', 'Incident', 'Other'];
