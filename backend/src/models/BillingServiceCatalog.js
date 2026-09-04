import mongoose from 'mongoose';
import { BILL_ITEM_SOURCE_TYPES } from '../config/billingStatus.js';

const billingServiceCatalogSchema = new mongoose.Schema(
  {
    serviceCode: { type: String, required: true, trim: true, uppercase: true, unique: true, maxlength: 30 },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    category: { type: String, enum: BILL_ITEM_SOURCE_TYPES, default: 'Other' },
    description: { type: String, trim: true, maxlength: 500 },
    // Integer minor units (paise) — see backend/README.md "Money precision".
    defaultPriceMinor: { type: Number, required: true, min: 0 },
    taxRatePercent: { type: Number, default: 0, min: 0, max: 100 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const BillingServiceCatalog = mongoose.model('BillingServiceCatalog', billingServiceCatalogSchema);
