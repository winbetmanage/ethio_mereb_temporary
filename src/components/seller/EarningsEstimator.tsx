"use client";

import { useState } from "react";
import { IconCalculator } from "@tabler/icons-react";
import { MARKETPLACE_RULES } from "@/config/marketplace";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/badges";
import { formatETB, formatPercent } from "@/lib/utils/money";
import { estimateEarnings } from "@/lib/utils/pricing";

export interface EarningsEstimatorProps {
  /** Seller's commission rate as a decimal string, e.g. "0.0800" or "0.1200". */
  commissionRate: string;
  isNewSeller: boolean;
  newSellerWindowEndsAt?: string | null;
  /** Controlled price (from ProductForm). When omitted the component renders its own price input. */
  price?: string;
  className?: string;
}

const DEFAULT_SAMPLE_PRICE = "1500";

/**
 * Shows exactly what a seller keeps from a sale after commission — using the
 * same decimal.js pricing helpers as order creation (no floating point).
 */
export function EarningsEstimator({
  commissionRate,
  isNewSeller,
  newSellerWindowEndsAt,
  price: controlledPrice,
  className,
}: EarningsEstimatorProps) {
  const [internalPrice, setInternalPrice] = useState(DEFAULT_SAMPLE_PRICE);
  const priceValue = controlledPrice !== undefined ? controlledPrice : internalPrice;
  const isControlled = controlledPrice !== undefined;

  const numericPrice = Number(priceValue);
  const valid = Number.isFinite(numericPrice) && numericPrice >= 0 && priceValue.trim() !== "";
  const estimate = valid ? estimateEarnings(priceValue, 1, commissionRate) : null;

  return (
    <div className={cn("rounded-2xl border border-line bg-surface-muted/60 p-4", className)}>
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
          <IconCalculator className="size-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold text-ink">Your share of each sale</p>
          <p className="text-xs text-ink-muted">
            Commission {formatPercent(commissionRate)}{isNewSeller ? " for new sellers" : ""}
          </p>
        </div>
      </div>

      {!isControlled ? (
        <div className="mt-4">
          <label htmlFor="earnings-price" className="em-label">
            Sample selling price (ETB)
          </label>
          <input
            id="earnings-price"
            type="number"
            inputMode="decimal"
            min={MARKETPLACE_RULES.pricing.minProductPriceEtb}
            step="1"
            value={internalPrice}
            onChange={(event) => setInternalPrice(event.target.value)}
            className="em-input"
          />
        </div>
      ) : null}

      {estimate ? (
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-ink-muted">Buyer pays</dt>
            <dd className="font-semibold tabular-nums text-ink">{formatETB(estimate.lineTotal)}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-ink-muted">
              Ethiomereb commission ({estimate.ratePercent})
            </dt>
            <dd className="font-medium tabular-nums text-ink-muted">
              − {formatETB(estimate.platformFee)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-line pt-2">
            <dt className="font-semibold text-ink">You receive</dt>
            <dd className="text-xl font-extrabold tabular-nums text-brand-dark" aria-live="polite">
              {formatETB(estimate.sellerEarning)}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="mt-4 text-xs text-ink-muted">Enter a price to see how much you get.</p>
      )}

      {isNewSeller && newSellerWindowEndsAt ? (
        <p className="mt-3 text-xs leading-5 text-ink-muted">
          This is the new seller commission. It ends on {formatDate(newSellerWindowEndsAt)}.
        </p>
      ) : null}
    </div>
  );
}

export default EarningsEstimator;
