/**
 * Money helpers — ETB only, decimal.js everywhere.
 *
 * Rules:
 *  - Never use JS floating point arithmetic for money (0.1 + 0.2 !== 0.3).
 *  - All persisted/computed amounts are rounded HALF_UP to 2 decimal places.
 *  - This module is isomorphic (safe in Client Components); it never imports Prisma.
 */
import Decimal from "decimal.js";
import { MARKETPLACE_RULES } from "@/config/marketplace";

// Configure the single decimal.js constructor used across the app.
Decimal.set({
  precision: 24,
  rounding: Decimal.ROUND_HALF_UP,
  toExpNeg: -9,
  toExpPos: 21,
});

export { Decimal };

/** Anything that can be converted to a Decimal without precision loss. */
export type MoneyInput = Decimal | string | number | { toString(): string };

export const CURRENCY = MARKETPLACE_RULES.currency.code;

/** Convert an input to a Decimal. Numbers are converted via their string form. */
export function toDecimal(value: MoneyInput): Decimal {
  if (value instanceof Decimal) return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Invalid money value: non-finite number");
    return new Decimal(value.toString());
  }
  return new Decimal(value.toString());
}

/** Round HALF_UP to 2 decimal places (the only rounding used for money). */
export function roundMoney(value: MoneyInput): Decimal {
  return toDecimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

/** Canonical string form: "1250.00" (never "-0.00"). */
export function toMoneyString(value: MoneyInput): string {
  const rounded = roundMoney(value);
  return rounded.isZero() ? "0.00" : rounded.toFixed(2);
}

export function addMoney(...values: MoneyInput[]): Decimal {
  return values.reduce<Decimal>((sum, value) => sum.plus(toDecimal(value)), new Decimal(0));
}

export function subMoney(a: MoneyInput, b: MoneyInput): Decimal {
  return toDecimal(a).minus(toDecimal(b));
}

export function mulMoney(a: MoneyInput, b: MoneyInput): Decimal {
  return toDecimal(a).times(toDecimal(b));
}

export function negateMoney(value: MoneyInput): Decimal {
  return toDecimal(value).negated();
}

export function absMoney(value: MoneyInput): Decimal {
  return toDecimal(value).abs();
}

export function minMoney(a: MoneyInput, b: MoneyInput): Decimal {
  const left = toDecimal(a);
  const right = toDecimal(b);
  return left.lessThanOrEqualTo(right) ? left : right;
}

export function maxMoney(a: MoneyInput, b: MoneyInput): Decimal {
  const left = toDecimal(a);
  const right = toDecimal(b);
  return left.greaterThanOrEqualTo(right) ? left : right;
}

export function isZeroMoney(value: MoneyInput): boolean {
  return toDecimal(value).isZero();
}

export function isPositiveMoney(value: MoneyInput): boolean {
  return toDecimal(value).greaterThan(0);
}

export function moneyGte(a: MoneyInput, b: MoneyInput): boolean {
  return toDecimal(a).greaterThanOrEqualTo(toDecimal(b));
}

export function moneyLt(a: MoneyInput, b: MoneyInput): boolean {
  return toDecimal(a).lessThan(toDecimal(b));
}

/** True when `value` is a valid non-negative amount with at most 2 decimals. */
export function isValidMoneyString(value: string): boolean {
  return /^\d{1,9}(\.\d{1,2})?$/.test(value.trim());
}

/** Round a rate (e.g. 0.08) to 4 decimals for storage in Decimal(5,4) columns. */
export function toRateString(value: MoneyInput): string {
  const rate = toDecimal(value).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
  return rate.isZero() ? "0.0000" : rate.toFixed(4);
}

const numberFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const compactFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export interface FormatEtbOptions {
  /** "ETB 1,250.00" (default) or "1,250.00" without the prefix. */
  withSymbol?: boolean;
  /** Use compact notation for large amounts ("ETB 12.5K", "ETB 1.2M"). */
  compact?: boolean;
  /** Prefix positive values with "+" and keep "-" for negatives. */
  signed?: boolean;
}

/**
 * Format an ETB amount for display. Formatting is the ONLY place a Decimal is
 * converted to a JS number, and only for Intl digit grouping (display-only).
 */
export function formatETB(value: MoneyInput, options: FormatEtbOptions = {}): string {
  const { withSymbol = true, compact = false, signed = false } = options;
  const decimal = roundMoney(value);
  const negative = decimal.isNegative() && !decimal.isZero();
  const absolute = decimal.abs();
  let formatted: string;

  if (compact && absolute.greaterThanOrEqualTo(10_000)) {
    formatted = compactFormatter.format(absolute.toNumber());
  } else {
    formatted = numberFormatter.format(absolute.toNumber());
  }

  const sign = negative ? "-" : signed && !decimal.isZero() ? "+" : "";
  return `${sign}${withSymbol ? `${CURRENCY} ` : ""}${formatted}`;
}

/** "0.08" → "8%" (handy for rate labels). */
export function formatPercent(rate: MoneyInput, maxFractionDigits = 2): string {
  const percent = toDecimal(rate).times(100).toDecimalPlaces(maxFractionDigits, Decimal.ROUND_HALF_UP);
  return `${percent.toString()}%`;
}
