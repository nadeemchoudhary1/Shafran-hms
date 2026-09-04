// Pharmacy Inventory + Medicine Issues API (Step 14E). Reuses
// src/api/client.js — no second HTTP client. Stock status
// (Normal/Low Stock/Near Expiry/Expired) is always the backend's own
// `batch.stockStatus` (computeBatchStockStatus in
// pharmacyInventoryService.js) — never recomputed here. Batch selection
// for dispensing is never client-side either: the backend allocates via
// FEFO (First-Expiry-First-Out) across active, unexpired, in-stock
// batches — createIssue only ever takes { medicineId, quantity }.
import { api } from './client.js'

// --- Medicine catalog --------------------------------------------------

export const listMedicines = async ({ q, category, isActive, page = 1, limit = 50 } = {}) => {
  const { data } = await api.get('/pharmacy/medicines', { q, category, isActive, page, limit })
  return data // { items, page, limit, total }
}

export const getMedicine = async (id) => {
  const { data } = await api.get(`/pharmacy/medicines/${id}`)
  return data.medicine
}

export const createMedicine = async (payload) => {
  const { data } = await api.post('/pharmacy/medicines', payload)
  return data.medicine
}

export const updateMedicine = async (id, updates) => {
  const { data } = await api.patch(`/pharmacy/medicines/${id}`, updates)
  return data.medicine
}

// --- Batches / stock -----------------------------------------------------

export const listBatches = async ({ medicineId, batchNumber, supplier, status, page = 1, limit = 50 } = {}) => {
  const { data } = await api.get('/pharmacy/batches', { medicineId, batchNumber, supplier, status, page, limit })
  return data // { items: [{ ...batch, stockStatus }], page, limit, total }
}

export const getBatch = async (id) => {
  const { data } = await api.get(`/pharmacy/batches/${id}`)
  return data.batch
}

/**
 * Stock-in for an existing medicine. Topping up an existing batch number
 * for the same medicine never overwrites its expiryDate (the backend
 * would silently corrupt FEFO ordering) — it only adds quantity.
 */
export const addStock = async (payload) => {
  const { data } = await api.post('/pharmacy/batches', payload)
  return data // { batch, transaction }
}

export const updateBatch = async (id, updates) => {
  const { data } = await api.patch(`/pharmacy/batches/${id}`, updates)
  return data.batch
}

// Signed quantity: negative decrements (backend rejects if it would go
// negative, 409), positive increments. Always requires a reason.
export const adjustStock = async ({ batchId, quantity, reason }) => {
  const { data } = await api.patch('/pharmacy/inventory/adjust', { batchId, quantity, reason })
  return data // { batch, transaction }
}

export const listTransactions = async ({ medicineId, batchId, transactionType, dateFrom, dateTo, page = 1, limit = 50 } = {}) => {
  const { data } = await api.get('/pharmacy/inventory/transactions', { medicineId, batchId, transactionType, dateFrom, dateTo, page, limit })
  return data // { items, page, limit, total }
}

// --- Medicine issues (dispensing) -----------------------------------------

export const listMedicineIssues = async ({ patientId, prescriptionId, page = 1, limit = 20 } = {}) => {
  const { data } = await api.get('/pharmacy/issues', { patientId, prescriptionId, page, limit })
  return data // { items, page, limit, total }
}

export const getMedicineIssue = async (id) => {
  const { data } = await api.get(`/pharmacy/issues/${id}`)
  return data.issue
}

/**
 * `items` is `[{ medicineId, quantity }]` only — no batch. The backend
 * allocates FEFO across active batches and may only partially fulfil a
 * line if stock is insufficient (never negative, never more than
 * requested/remaining-prescribed).
 */
export const createMedicineIssue = async ({ prescriptionId, items, notes }) => {
  const { data } = await api.post('/pharmacy/issues', { prescriptionId, items, notes })
  return data.issue
}

export const returnMedicine = async ({ issueId, medicineId, quantity, reason }) => {
  const { data } = await api.post('/pharmacy/issues/return', { issueId, medicineId, quantity, reason })
  return data.transaction
}
