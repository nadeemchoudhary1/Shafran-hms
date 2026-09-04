// Consultation lifecycle. Deviates from DATABASE-SCHEMA.md's plain
// `Draft, Completed` — the Step 5 task brief explicitly specifies this
// richer Draft -> In Progress -> Finalized (-> Amended) workflow with
// hard write-protection once finalized, which the simpler two-state model
// doesn't express. See backend/README.md "Deviations".
export const CONSULTATION_STATUSES = ['Draft', 'In Progress', 'Finalized', 'Amended'];

// Once finalized (or amended — an amended record is still a finalized
// record with corrections applied), a consultation is locked to ordinary
// edits; only the dedicated amend endpoint may touch it, per §7/§9 of the
// task brief.
export const LOCKED_CONSULTATION_STATUSES = ['Finalized', 'Amended'];

export const EDITABLE_CONSULTATION_STATUSES = ['Draft', 'In Progress'];

export const TREATMENT_RESPONSES = [
  'Initial',
  'Improving',
  'Stable',
  'Needs Review',
  'No Significant Change',
];

export const DIAGNOSIS_TYPES = ['Provisional', 'Confirmed', 'Differential', 'Ruled Out'];

export const INVESTIGATION_TYPES = ['Lab', 'Radiology'];
