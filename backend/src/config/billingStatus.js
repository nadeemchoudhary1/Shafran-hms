// Billing lifecycle. DATABASE-SCHEMA.md §16 models a single `status` enum
// (Unpaid/Partially Paid/Paid) with no Draft/Issued concept. The Step 10
// task brief explicitly asks for two independent dimensions — a bill
// *lifecycle* status and a *payment* status — and lists Draft/Issued/
// Cancelled/Refunded as lifecycle values. Followed as the more specific,
// more recent instruction; see backend/README.md "Deviations".

// Lifecycle status — set explicitly (create/issue/cancel), never derived.
export const BILL_STATUSES = ['Draft', 'Issued', 'Cancelled', 'Refunded'];

// Payment status — always *derived* server-side from paidAmountMinor vs
// totalMinor on every mutation, never client-settable and never set via
// the generic status endpoint.
export const PAYMENT_STATUSES = ['Unpaid', 'Partially Paid', 'Paid'];

// Reachable via PATCH /:id/status and the dedicated /issue, /cancel
// endpoints. Draft -> Issued only through POST /:id/issue (not the
// generic endpoint) so issuing a bill can enforce "must have at least one
// item" without duplicating that rule into a generic transition table.
// -> Refunded is never reachable through the generic endpoint at all —
// only the refund service can set it, once every payment on the bill has
// been fully reversed.
export const GENERIC_STATUS_TRANSITIONS = {
  Draft: ['Cancelled'],
  Issued: ['Cancelled'],
  Cancelled: [],
  Refunded: [],
};

export const isValidGenericStatusTransition = (from, to) =>
  Array.isArray(GENERIC_STATUS_TRANSITIONS[from]) && GENERIC_STATUS_TRANSITIONS[from].includes(to);

// A bill only ever accepts new payments while Issued — never Draft (not
// yet finalized), Cancelled, or Refunded.
export const PAYABLE_BILL_STATUSES = ['Issued'];

export const derivePaymentStatus = (paidAmountMinor, totalAmountMinor) => {
  if (paidAmountMinor <= 0) return 'Unpaid';
  if (paidAmountMinor >= totalAmountMinor) return 'Paid';
  return 'Partially Paid';
};

export const PAYMENT_METHODS = ['Cash', 'Card', 'Bank Transfer', 'UPI', 'Insurance', 'Other'];

// Per DATABASE-SCHEMA.md §16's `items: [{ description, amount }]`,
// generalized into a typed `sourceType` so the same flexible item shape
// covers every chargeable service without per-module hardcoding (§4 of
// the task brief).
export const BILL_ITEM_SOURCE_TYPES = [
  'Consultation',
  'Lab',
  'Radiology',
  'Medicine',
  'Procedure',
  'RoomCharge',
  'Other',
];

export const DISCOUNT_TYPES = ['None', 'Percentage', 'Fixed'];

// A discount above this percentage-of-subtotal threshold requires the
// `billing.discount` permission on top of `billing.create`/`billing.update`
// — below it, any billing operator can apply a routine discount. Not
// itself specified by AUTHORIZATION-MATRIX.md (which has no
// `billing.discount` key at all); added per the task brief's explicit
// "a normal billing operator should not automatically be able to give
// unlimited discounts" requirement. See backend/README.md "Deviations".
export const DISCOUNT_AUTO_APPROVE_MAX_PERCENT = 10;

export const PAYMENT_STATUSES_LOCKED_FOR_EDIT = ['Paid'];
