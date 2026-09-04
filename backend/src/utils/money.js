// All monetary values in this module are integers in minor currency units
// (paise for INR) — every calculation here is integer arithmetic with a
// single explicit rounding point (percentage tax), never floats, per the
// task brief's "avoid floating-point precision errors for monetary
// calculations" requirement. See backend/README.md "Money precision".

import { ApiError } from './ApiError.js';

const percentOf = (amountMinor, ratePercent) => Math.round((amountMinor * ratePercent) / 100);

/**
 * Computes one bill item's server-authoritative monetary fields from
 * client-supplied quantity/unitPrice/taxRate. Never trusts a client-sent
 * lineSubtotal/lineTax/lineTotal — those three are always recomputed here.
 */
export const computeLineItem = ({ quantity, unitPriceMinor, taxRatePercent = 0 }) => {
  const lineSubtotalMinor = quantity * unitPriceMinor;
  const lineTaxAmountMinor = percentOf(lineSubtotalMinor, taxRatePercent);
  const lineTotalMinor = lineSubtotalMinor + lineTaxAmountMinor;
  return { lineSubtotalMinor, lineTaxAmountMinor, lineTotalMinor };
};

/**
 * Computes a bill's server-authoritative aggregate fields from its items
 * plus a single bill-level discount. Tax is always the sum of each item's
 * own (already-computed) line tax — a discount reduces the final payable
 * total directly, it never silently reduces the tax actually due, closing
 * off "discount my way out of configured tax" as an attack. See §9/§35.
 */
export const computeBillTotals = (items, { discountType = 'None', discountValue = 0 } = {}) => {
  const subtotalMinor = items.reduce((sum, item) => sum + item.lineSubtotalMinor, 0);
  const taxAmountMinor = items.reduce((sum, item) => sum + item.lineTaxAmountMinor, 0);
  const preDiscountTotalMinor = subtotalMinor + taxAmountMinor;

  let discountAmountMinor = 0;
  if (discountType === 'Percentage') {
    if (discountValue < 0 || discountValue > 100) {
      throw new ApiError(400, 'Percentage discount must be between 0 and 100');
    }
    discountAmountMinor = percentOf(subtotalMinor, discountValue);
  } else if (discountType === 'Fixed') {
    if (discountValue < 0) {
      throw new ApiError(400, 'Discount amount cannot be negative');
    }
    discountAmountMinor = Math.round(discountValue);
  }

  if (discountAmountMinor > subtotalMinor) {
    throw new ApiError(400, 'Discount cannot exceed the bill subtotal');
  }

  const totalMinor = preDiscountTotalMinor - discountAmountMinor;
  if (totalMinor < 0) {
    throw new ApiError(400, 'Discount cannot result in a negative total');
  }

  return { subtotalMinor, taxAmountMinor, discountAmountMinor, totalMinor };
};
