// Hospital Inventory API (Step 14H) — non-pharmacy assets/consumables/
// equipment. Completely separate from Pharmacy Inventory (Step 8,
// src/api/pharmacyService.js): different backend module
// (hospitalInventoryService.js), different models, different routes
// (/api/hospital-inventory/*), nothing shared. Every quantity-changing
// operation moves units between five backend-tracked buckets
// (available/assigned/damaged/maintenance/retired) atomically — never
// edited directly here; `item.status` is always the backend's own
// derived value (deriveStatus in hospitalInventoryStatus.js).
import { api } from './client.js'

export const getSummary = async () => {
  const { data } = await api.get('/hospital-inventory/summary')
  return data // { totalItems, byStatus, byType, lowStockItems }
}

export const listItems = async ({ q, itemCode, serialNumber, category, itemType, department, location, status, condition, lowStock, page = 1, limit = 50 } = {}) => {
  const { data } = await api.get('/hospital-inventory/items', { q, itemCode, serialNumber, category, itemType, department, location, status, condition, lowStock, page, limit })
  return data // { items, page, limit, total }
}

export const getItem = async (id) => {
  const { data } = await api.get(`/hospital-inventory/items/${id}`)
  return data.item
}

export const createItem = async (payload) => {
  const { data } = await api.post('/hospital-inventory/items', payload)
  return data.item
}

export const updateItem = async (id, updates) => {
  const { data } = await api.patch(`/hospital-inventory/items/${id}`, updates)
  return data.item
}

export const stockIn = async (id, { quantity, reason, reference, notes }) => {
  const { data } = await api.post(`/hospital-inventory/items/${id}/stock-in`, { quantity, reason, reference, notes })
  return data.item
}

export const stockOut = async (id, { quantity, reason, reference, notes }) => {
  const { data } = await api.post(`/hospital-inventory/items/${id}/stock-out`, { quantity, reason, reference, notes })
  return data.item
}

// Signed delta; negative is guarded against going below zero available
// quantity (atomic, backend-enforced).
export const adjustQuantity = async (id, { delta, reason }) => {
  const { data } = await api.post(`/hospital-inventory/items/${id}/adjust`, { delta, reason })
  return data.item
}

// No personnel-assignment picker here by design — the backend's
// `assignedTo` is optional and this frontend only ever sets
// department/location, matching the brief's explicit "do not invent a
// personnel assignment system" instruction.
export const assignItem = async (id, { quantity, toLocation, toDepartment, reason, reference, notes }) => {
  const { data } = await api.post(`/hospital-inventory/items/${id}/assign`, { quantity, toLocation, toDepartment, reason, reference, notes })
  return data.item
}

export const transferItem = async (id, { toLocation, toDepartment, reason, reference, notes }) => {
  const { data } = await api.post(`/hospital-inventory/items/${id}/transfer`, { toLocation, toDepartment, reason, reference, notes })
  return data.item
}

export const returnItem = async (id, { quantity, reason, reference, notes }) => {
  const { data } = await api.post(`/hospital-inventory/items/${id}/return`, { quantity, reason, reference, notes })
  return data.item
}

export const markDamaged = async (id, { quantity, fromBucket, reason, notes }) => {
  const { data } = await api.post(`/hospital-inventory/items/${id}/damage`, { quantity, fromBucket, reason, notes })
  return data.item
}

export const sendForMaintenance = async (id, { quantity, fromBucket, reason, notes }) => {
  const { data } = await api.post(`/hospital-inventory/items/${id}/maintenance`, { quantity, fromBucket, reason, notes })
  return data.item
}

export const returnFromMaintenance = async (id, { quantity, outcome, reason, notes }) => {
  const { data } = await api.post(`/hospital-inventory/items/${id}/maintenance-return`, { quantity, outcome, reason, notes })
  return data.item
}

// Historical, irreversible-in-practice state — never deletes the item.
export const retireItem = async (id, { quantity, fromBucket, reason, notes }) => {
  const { data } = await api.post(`/hospital-inventory/items/${id}/retire`, { quantity, fromBucket, reason, notes })
  return data.item
}

export const listTransactions = async ({ itemId, transactionType, dateFrom, dateTo, page = 1, limit = 50 } = {}) => {
  const { data } = await api.get('/hospital-inventory/transactions', { itemId, transactionType, dateFrom, dateTo, page, limit })
  return data // { items, page, limit, total }
}
