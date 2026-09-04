import mongoose from 'mongoose';
import { ITEM_TYPES, CONDITIONS, ITEM_STATUSES } from '../config/hospitalInventoryStatus.js';

// Non-pharmacy hospital assets/consumables/equipment — see
// backend/README.md "Hospital Inventory". Deliberately never references
// Medicine/PharmacyBatch (Step 8); a completely separate module.
const hospitalInventoryItemSchema = new mongoose.Schema(
  {
    itemCode: { type: String, required: true, unique: true },
    itemName: { type: String, required: true, trim: true, maxlength: 200 },
    category: { type: String, trim: true, maxlength: 120 },
    subcategory: { type: String, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 1000 },
    itemType: { type: String, enum: ITEM_TYPES, default: 'Other' },

    brand: { type: String, trim: true, maxlength: 120 },
    model: { type: String, trim: true, maxlength: 120 },
    // Only meaningful for individually-tracked assets/equipment — sparse
    // so bulk consumables (which never set it) don't collide on `null`.
    serialNumber: { type: String, trim: true, maxlength: 120, sparse: true, unique: true },

    // The five buckets always sum to `quantity` — enforced by
    // hospitalInventoryService's atomic bucket-move helper.
    quantity: { type: Number, required: true, default: 0, min: 0 },
    availableQuantity: { type: Number, required: true, default: 0, min: 0 },
    assignedQuantity: { type: Number, required: true, default: 0, min: 0 },
    damagedQuantity: { type: Number, required: true, default: 0, min: 0 },
    maintenanceQuantity: { type: Number, required: true, default: 0, min: 0 },
    retiredQuantity: { type: Number, required: true, default: 0, min: 0 },

    unit: { type: String, trim: true, maxlength: 30, default: 'piece' },

    location: { type: String, trim: true, maxlength: 150 },
    department: { type: String, trim: true, maxlength: 120 },
    wardId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ward' },
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room' },

    // Who/where the assigned units currently sit with — meaningful only
    // while assignedQuantity > 0; a bulk item split across several
    // assignees is out of scope (documented simplification, see README).
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    condition: { type: String, enum: CONDITIONS, default: 'New' },
    status: { type: String, enum: ITEM_STATUSES, default: 'Available', index: true },

    purchaseDate: { type: Date },
    // Integer minor currency units (paise) — same convention as Billing
    // (Step 10), see backend/README.md "Money precision".
    purchasePriceMinor: { type: Number, min: 0 },
    supplier: { type: String, trim: true, maxlength: 200 },
    warrantyExpiry: { type: Date },
    warrantyInfo: { type: String, trim: true, maxlength: 500 },

    // Only meaningful for consumables/supplies — undefined/0 for assets.
    minimumStock: { type: Number, min: 0, default: 0 },

    notes: { type: String, trim: true, maxlength: 1000 },

    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

hospitalInventoryItemSchema.index({ itemName: 'text' });
hospitalInventoryItemSchema.index({ category: 1 });
hospitalInventoryItemSchema.index({ itemType: 1 });
hospitalInventoryItemSchema.index({ department: 1 });
hospitalInventoryItemSchema.index({ location: 1 });
hospitalInventoryItemSchema.index({ condition: 1 });
hospitalInventoryItemSchema.index({ createdAt: -1 });

export const HospitalInventoryItem = mongoose.model('HospitalInventoryItem', hospitalInventoryItemSchema);
