"use client";

import { useState } from "react";
import { Slider } from "@/components/shadcn/slider";
import { Tabs, TabsList, TabsTrigger } from "@/components/shadcn/tabs";
import { formatETB, formatPercent, mulMoney, roundMoney, subMoney } from "@/lib/utils/money";

export interface EarningsCalculatorProps {
  newSellerRate: number;
  standardRate: number;
  newSellerDays: number;
  minPrice: number;
}

const MAX_PRICE = 5000;
const STEP = 50;

/** Lets a seller see what they keep from a sale, using the live commission rules. */
export function EarningsCalculator({ newSellerRate, standardRate, newSellerDays, minPrice }: EarningsCalculatorProps) {
  const [position, setPosition] = useState(500);
  const [plan, setPlan] = useState("new");

  const price = Math.max(minPrice, position);
  const hasNewSellerRate = newSellerRate < standardRate;
  const rate = hasNewSellerRate && plan === "new" ? newSellerRate : standardRate;
  const fee = roundMoney(mulMoney(price, rate));
  const kept = subMoney(price, fee);

  return (
    <div className="receipt-edge mx-auto w-full max-w-lg bg-white px-6 pb-12 pt-8 sm:px-9 sm:pb-14 lg:rotate-2">
      {hasNewSellerRate ? (
      <Tabs value={plan} onValueChange={setPlan}>
        <TabsList aria-label="Commission period" className="grid w-full grid-cols-2">
          <TabsTrigger value="new" className="px-2">
            First {newSellerDays} days
          </TabsTrigger>
          <TabsTrigger value="standard" className="px-2">
            After that
          </TabsTrigger>
        </TabsList>
      </Tabs>
      ) : null}

      <div className="mt-7 flex items-baseline justify-between gap-3">
        <span className="text-base text-ink-muted">Your price</span>
        <span className="text-xl font-bold tabular-nums text-ink">{formatETB(price)}</span>
      </div>
      <Slider
        className="mt-1"
        thumbLabel="Your price"
        thumbValueText={formatETB(price)}
        min={0}
        max={MAX_PRICE}
        step={STEP}
        value={[position]}
        onValueChange={([value]) => setPosition(value ?? 0)}
      />

      <dl className="mt-4 border-t-2 border-dashed border-ink/25 pt-5" aria-live="polite">
        <div className="flex items-baseline justify-between gap-3 text-base text-ink-muted">
          <dt>Commission ({formatPercent(rate)})</dt>
          <dd className="tabular-nums">{formatETB(fee)}</dd>
        </div>
        <div className="mt-4">
          <dt className="text-base font-semibold text-ink">You keep</dt>
          <dd className="mt-1 font-display text-5xl font-extrabold tabular-nums tracking-tight text-brand-dark sm:text-6xl">
            {formatETB(kept)}
          </dd>
        </div>
      </dl>
    </div>
  );
}
