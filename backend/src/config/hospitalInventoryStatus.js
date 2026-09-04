// Hospital Inventory (non-pharmacy assets/consumables/equipment) — kept
// entirely separate from Pharmacy Inventory (Medicine/PharmacyBatch,
// Step 8). No document here ever references a Medicine or PharmacyBatch,
// and nothing in Step 8 is modified.

export const ITEM_TYPES = ['Asset', 'Consumable', 'Equipment', 'Furniture', 'Supply', 'Other'];

export const CONDITIONS = ['New', 'Good', 'Fair', 'Damaged', 'Under Maintenance', 'Retired'];

export const ITEM_STATUSES = ['Available', 'Assigned', 'Maintenance', 'Damaged', 'Retired', 'Out of Stock'];

// Every quantity-changing operation moves units between these five
// buckets — `quantity` is always their sum, enforced by
// hospitalInventoryService's atomic bucket-move helper, never edited
// directly except by STOCK_IN/STOCK_OUT/ADJUSTMENT (which change the
// total) — see backend/README.md "Hospital Inventory".
export const QUANTITY_BUCKETS = ['availableQuantity', 'assignedQuantity', 'damagedQuantity', 'maintenanceQuantity', 'retiredQuantity'];

export const TRANSACTION_TYPES = [
  'STOCK_IN',
  'STOCK_OUT',
  'ASSIGN',
  'TRANSFER',
  'RETURN',
  'DAMAGE',
  'MAINTENANCE',
  'MAINTENANCE_RETURN',
  'ADJUSTMENT',
  'RETIRE',
];

/**
 * Derives an item's simple top-level `status` from its quantity buckets.
 * For a single-unit asset (quantity === 1) the status mirrors whichever
 * bucket holds that one unit. For bulk consumables/supplies (quantity >
 * 1), status reflects overall availability — Retired only once every
 * unit has been retired, Out of Stock once none remain available (the
 * rest may be assigned/damaged/in maintenance), Available otherwise.
 */
export const deriveStatus = (item) => {
  const { quantity, availableQuantity, assignedQuantity, damagedQuantity, maintenanceQuantity, retiredQuantity } = item;

  if (retiredQuantity >= quantity && quantity > 0) return 'Retired';

  if (quantity === 1) {
    if (assignedQuantity === 1) return 'Assigned';
    if (damagedQuantity === 1) return 'Damaged';
    if (maintenanceQuantity === 1) return 'Maintenance';
    if (availableQuantity === 1) return 'Available';
  }

  if (availableQuantity <= 0) return 'Out of Stock';
  return 'Available';
};
