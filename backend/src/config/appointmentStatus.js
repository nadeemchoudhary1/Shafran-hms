// Single source of truth for the appointment lifecycle, per Step 4 task
// brief §3. Centralized here (not scattered across controllers) so
// "is X -> Y a legal transition" is answered in exactly one place.

export const APPOINTMENT_STATUSES = [
  'Requested',
  'Confirmed',
  'Arrived',
  'Waiting',
  'In Consultation',
  'Completed',
  'Cancelled',
  'No-show',
];

// Terminal states have no outgoing transitions — reaching them ends the
// appointment's lifecycle (an administrative correction workflow, if ever
// needed, is explicitly out of scope here per the task brief).
export const APPOINTMENT_STATUS_TRANSITIONS = {
  Requested: ['Confirmed', 'Cancelled'],
  Confirmed: ['Arrived', 'Cancelled', 'No-show'],
  Arrived: ['Waiting'],
  Waiting: ['In Consultation'],
  'In Consultation': ['Completed'],
  Completed: [],
  Cancelled: [],
  'No-show': [],
};

export const isValidStatusTransition = (from, to) =>
  Array.isArray(APPOINTMENT_STATUS_TRANSITIONS[from]) && APPOINTMENT_STATUS_TRANSITIONS[from].includes(to);

export const APPOINTMENT_TYPES = ['Online', 'Offline', 'Walk-in', 'Follow-up'];

// Who initiated the booking — always server-derived from the actor, never
// client-supplied. "Walk-in"-ness is already captured by appointmentType,
// so this only needs to distinguish staff-booked from self-booked.
export const APPOINTMENT_BOOKING_SOURCES = ['Reception', 'Self'];

// Statuses that still "occupy" a doctor's time slot — used for the
// conflict check (§21). A cancelled/no-show/completed appointment frees
// the slot.
export const ACTIVE_APPOINTMENT_STATUSES = [
  'Requested',
  'Confirmed',
  'Arrived',
  'Waiting',
  'In Consultation',
];
