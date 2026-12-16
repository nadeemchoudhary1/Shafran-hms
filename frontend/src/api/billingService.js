// Billing API (Step 14G). All money fields are integers in minor
// currency units (paise/cents) on the wire — the backend never accepts
// or returns a float for money (utils/money.js). `toMinor`/`fromMinor`
// below are the only place this frontend converts between the display
// unit (e.g. "125.50") and the wire unit (12550) — every calculation
// itself (subtotal/tax/discount/total/balance) stays server-authoritative;
// nothing here recomputes them.
import { api } from './client.js'

export const toMinor = (amount) => Math.round((Number(amount) || 0) * 100)
export const fromMinor = (minor) => (Number(minor) || 0) / 100
export const formatMoney = (minor, currency = '') => `${currency ? currency + ' ' : ''}${fromMinor(minor).toFixed(2)}`

// --- Service catalog (read-only here — creating/editing the catalog
// itself requires billing.manage, which the billing role does not hold
// by default) ---------------------------------------------------------

export const listServices = async ({ category, isActive, q, page = 1, limit = 100 } = {}) => {
  const { data } = await api.get('/billing/services', { category, isActive, q, page, limit })
  return data // { items, page, limit, total }
}

// --- Bills -----------------------------------------------------------------

export const listBills = async ({ patientId, visitId, admissionId, billNo, billStatus, paymentStatus, dateFrom, dateTo, page = 1, limit = 20 } = {}) => {
  const { data } = await api.get('/billing/bills', { patientId, visitId, admissionId, billNo, billStatus, paymentStatus, dateFrom, dateTo, page, limit })
  return data // { items, page, limit, total }
}

export const getBill = async (id) => {
  const { data } = await api.get(`/billing/bills/${id}`)
  return data.bill
}

export const logPrintBill = async (id) => {
  const { data } = await api.post(`/billing/bills/${id}/print`)
  return data
}

/**
 * Opens a bill at billStatus:'Draft' — patientId/visitId are the only
 * identity fields required; `visitId` must already belong to the
 * patient (backend-verified). Items may be supplied up front or added
 * one at a time afterward via addItem/chargeFromLab/etc while still
 * Draft.
 */
export const createBill = async (payload) => {
  const { data } = await api.post('/billing/bills', payload)
  return data.bill
}

export const updateBill = async (id, updates) => {
  const { data } = await api.patch(`/billing/bills/${id}`, updates)
  return data.bill
}

// Draft -> Issued. Requires at least one item. Only an Issued bill can
// accept payments.
export const issueBill = async (id) => {
  const { data } = await api.patch(`/billing/bills/${id}/issue`)
  return data.bill
}

// Only a bill with zero recorded payments can be cancelled — a paid bill
// must go through the refund workflow instead (backend-enforced).
export const cancelBill = async (id, reason) => {
  const { data } = await api.patch(`/billing/bills/${id}/cancel`, { reason })
  return data.bill
}

// Manual line item — only while the bill is Draft.
export const addItem = async (id, item) => {
  const { data } = await api.post(`/billing/bills/${id}/items`, item)
  return data // { bill, item }
}

/**
 * Source-charge endpoints — the only three the backend actually
 * implements (billingSourceService.js). There is no from-consultation,
 * from-ipd or from-opd endpoint; a manual line item (addItem, category
 * 'Consultation'/'Procedure'/'RoomCharge') is the only way to bill those,
 * since the backend has no dedicated integration for them. Duplicate
 * charges for the same source record are rejected server-side (a unique
 * BilledCharge row per sourceType+sourceId) — never trust/dedupe this in
 * the frontend.
 */
export const chargeFromLab = async (billId, payload) => {
  const { data } = await api.post(`/billing/bills/${billId}/items/from-lab`, payload)
  return data.bill
}

export const chargeFromRadiology = async (billId, payload) => {
  const { data } = await api.post(`/billing/bills/${billId}/items/from-radiology`, payload)
  return data.bill
}

export const chargeFromPharmacy = async (billId, payload) => {
  const { data } = await api.post(`/billing/bills/${billId}/items/from-pharmacy`, payload)
  return data.bill
}

// --- Payments ---------------------------------------------------------

export const listPayments = async ({ patientId, billId, method, dateFrom, dateTo, page = 1, limit = 20 } = {}) => {
  const { data } = await api.get('/billing/payments', { patientId, billId, method, dateFrom, dateTo, page, limit })
  return data // { items, page, limit, total }
}

export const getPayment = async (id) => {
  const { data } = await api.get(`/billing/payments/${id}`)
  return data.payment
}

// Atomic on the backend (a single conditional aggregation update) — can
// never over-collect past the bill's balance, even under concurrent
// requests; a losing race gets a real error here, not a silently wrong
// balance.
export const recordPayment = async (billId, { amountMinor, method, referenceNumber, notes }) => {
  const { data } = await api.post(`/billing/bills/${billId}/payments`, { amountMinor, method, referenceNumber, notes })
  return data // { payment, bill }
}

// Requires billing.refund, which the billing role does not hold by
// default (admin-only unless explicitly granted) — expect this to 403
// for a default billing user; the real error is surfaced, never masked.
export const refundPayment = async (paymentId, { amountMinor, reason }) => {
  const { data } = await api.post(`/billing/payments/${paymentId}/refund`, { amountMinor, reason })
  return data // { payment, bill }
}
