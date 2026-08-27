// Hospital ASSET inventory reference data (beds, furniture, equipment) —
// deliberately separate from src/demo/data/inventory.js (pharmacy medicine
// stock). See blueprint §4.
export const ASSET_CATEGORIES = [
  'Furniture', 'Medical Equipment', 'Mobility Equipment', 'Linen', 'Office Equipment', 'Electronics', 'Other',
]
export const ASSET_CONDITIONS = ['New', 'Good', 'Fair', 'Worn', 'Needs Repair']
export const ASSET_UNITS = ['Unit', 'Set', 'Pair', 'Box']

export function hospitalInventoryStatus(item) {
  if (item.condition === 'Needs Repair') return 'Damaged'
  if (item.underMaintenance) return 'Under Maintenance'
  if (item.available <= item.minStock) return 'Low Stock'
  return 'Normal'
}
