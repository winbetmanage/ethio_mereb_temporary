/**
 * Pricing & commission calculations shared by the server (order creation,
 * escrow, payouts) and the client (seller earnings estimator).
 *
 * Pure functions only — commission rates are passed in (admins set them) and all
 * arithmetic goes through decimal.js helpers in ./money.
 */
import { MARKETPLACE_RULES } from "@/config/marketplace";
import {
  Decimal,
  formatPercent,
  roundMoney,
  toDecimal,
  toMoneyString,
  toRateString,
  type MoneyInput,
} from "./money";

const DAY_MS = 24 * 60 * 60 * 1000;

export type DateInput = Date | string | null | undefined;

function toDate(value: DateInput): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** End of the new-seller commission window (approval date + 90 days). */
export function getNewSellerWindowEndsAt(approvedAt: DateInput): Date | null {
  const start = toDate(approvedAt);
  if (!start) return null;
  return new Date(start.getTime() + MARKETPLACE_RULES.commission.newSellerWindowDays * DAY_MS);
}

/** True while `at` is inside the 90-day window after seller approval (inclusive). */
export function isWithinNewSellerWindow(approvedAt: DateInput, at: Date = new Date()): boolean {
  const endsAt = getNewSellerWindowEndsAt(approvedAt);
  return endsAt !== null && at.getTime() <= endsAt.getTime();
}

/** The commission rates admins set, as fractions (0.12 = 12%). */
export interface CommissionRates {
  standardRate: number;
  newSellerRate: number;
}

/** The new-seller rate during a seller's first 90 days, otherwise the standard one. */
export function getCommissionRate(approvedAt: DateInput, rates: CommissionRates, at: Date = new Date()): Decimal {
  return new Decimal(isWithinNewSellerWindow(approvedAt, at) ? rates.newSellerRate : rates.standardRate);
}

export interface CommissionBreakdown {
  /** Rate as a 4-decimal string, ready for OrderItem.commissionRate. */
  rate: string;
  rateValue: Decimal;
  ratePercent: string;
  platformFee: Decimal;
  sellerEarning: Decimal;
  platformFeeText: string;
  sellerEarningText: string;
}

/**
 * Split a line total into platform commission and seller earnings.
 * Commission is rounded HALF_UP to 2 decimals once per line; the seller receives
 * the exact remainder so that platformFee + sellerEarning === lineTotal.
 */
export function calculateCommission(lineTotal: MoneyInput, rate: MoneyInput): CommissionBreakdown {
  const total = roundMoney(lineTotal);
  const rateValue = toDecimal(rate);
  const platformFee = roundMoney(total.times(rateValue));
  const sellerEarning = roundMoney(total.minus(platformFee));

  return {
    rate: toRateString(rateValue),
    rateValue,
    ratePercent: formatPercent(rateValue),
    platformFee,
    sellerEarning,
    platformFeeText: toMoneyString(platformFee),
    sellerEarningText: toMoneyString(sellerEarning),
  };
}

/** Convenience: commission split for a seller, applying the right rate automatically. */
export function calculateCommissionForSeller(
  lineTotal: MoneyInput,
  sellerApprovedAt: DateInput,
  rates: CommissionRates,
  at: Date = new Date(),
): CommissionBreakdown {
  return calculateCommission(lineTotal, getCommissionRate(sellerApprovedAt, rates, at));
}

export interface PricingLine {
  unitPrice: MoneyInput;
  quantity: number;
  sellerApprovedAt?: DateInput;
}

export interface PricedLine {
  index: number;
  unitPrice: Decimal;
  quantity: number;
  lineTotal: Decimal;
  rate: Decimal;
  platformFee: Decimal;
  sellerEarning: Decimal;
}

export interface OrderTotals {
  subtotal: Decimal;
  discountTotal: Decimal;
  total: Decimal;
  platformFeeTotal: Decimal;
  sellerEarningTotal: Decimal;
  lines: PricedLine[];
}

/**
 * Server-authoritative order maths. Buyers pay the sum of line totals (no buyer
 * fee, no shipping, VAT-inclusive in MVP). Discounts are reserved for future
 * promotions and default to zero.
 */
export function calculateOrderTotals(
  lines: PricingLine[],
  rates: CommissionRates,
  at: Date = new Date(),
): OrderTotals {
  const priced: PricedLine[] = lines.map((line, index) => {
    const quantity = Math.max(1, Math.trunc(line.quantity));
    const unitPrice = roundMoney(line.unitPrice);
    const lineTotal = roundMoney(unitPrice.times(quantity));
    const commission = calculateCommissionForSeller(lineTotal, line.sellerApprovedAt, rates, at);
    return {
      index,
      unitPrice,
      quantity,
      lineTotal,
      rate: commission.rateValue,
      platformFee: commission.platformFee,
      sellerEarning: commission.sellerEarning,
    };
  });

  const subtotal = roundMoney(priced.reduce((sum, line) => sum.plus(line.lineTotal), new Decimal(0)));
  const platformFeeTotal = roundMoney(priced.reduce((sum, line) => sum.plus(line.platformFee), new Decimal(0)));
  const sellerEarningTotal = roundMoney(priced.reduce((sum, line) => sum.plus(line.sellerEarning), new Decimal(0)));
  const discountTotal = new Decimal(0);
  const total = roundMoney(subtotal.minus(discountTotal));

  return { subtotal, discountTotal, total, platformFeeTotal, sellerEarningTotal, lines: priced };
}

export interface DiscountResult {
  discount: Decimal;
  total: Decimal;
}

/**
 * Percentage discount helper reserved for future campaigns/coupons.
 * Not wired into checkout yet (discountTotal is 0 for all MVP orders).
 */
export function applyPercentageDiscount(amount: MoneyInput, percentOff: MoneyInput): DiscountResult {
  const base = roundMoney(amount);
  const percent = toDecimal(percentOff);
  if (percent.lessThanOrEqualTo(0)) {
    return { discount: new Decimal(0), total: base };
  }
  const clamped = Decimal.min(percent, new Decimal(100));
  const discount = roundMoney(base.times(clamped).dividedBy(100));
  return { discount, total: roundMoney(base.minus(discount)) };
}

/** Client-side earnings estimate shown under the product price field. */
export interface EarningsEstimate {
  price: Decimal;
  lineTotal: Decimal;
  rate: Decimal;
  ratePercent: string;
  platformFee: Decimal;
  sellerEarning: Decimal;
}

export function estimateEarnings(
  price: MoneyInput,
  quantity: number,
  rate: MoneyInput,
): EarningsEstimate {
  const unitPrice = roundMoney(price);
  const lineTotal = roundMoney(unitPrice.times(Math.max(1, Math.trunc(quantity))));
  const commission = calculateCommission(lineTotal, rate);
  return {
    price: unitPrice,
    lineTotal,
    rate: commission.rateValue,
    ratePercent: commission.ratePercent,
    platformFee: commission.platformFee,
    sellerEarning: commission.sellerEarning,
  };
}
