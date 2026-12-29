"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/shadcn/tooltip";
import { formatETB } from "@/lib/utils/money";

export interface SalesChartProps {
  months: { month: string; gmv: string; commission: string; orders: number }[];
  /** Shown while there is nothing to plot. */
  emptyText?: string;
}

/** Round up to 1, 2, 2.5 or 5 × a power of ten, so the axis labels are tidy. */
function niceCeiling(value: number): number {
  const power = 10 ** Math.floor(Math.log10(value));
  return ([1, 2, 2.5, 5, 10].find((step) => step * power >= value) ?? 10) * power;
}

/** Released sales per month, as single-colour columns with details on hover or focus. */
export function SalesChart({
  months,
  emptyText = "Monthly sales appear here once buyers confirm delivery and sellers are paid.",
}: SalesChartProps) {
  const peak = Math.max(...months.map((month) => Number(month.gmv)));

  if (peak <= 0) {
    return (
      <div className="flex h-56 flex-col items-center justify-center rounded-xl bg-surface-muted px-6 text-center">
        <p className="text-base font-semibold text-ink">No sales yet</p>
        <p className="mt-1 max-w-sm text-sm leading-6 text-ink-muted">
          {emptyText}
        </p>
      </div>
    );
  }

  const max = niceCeiling(peak * 1.15);
  const peakIndex = months.findIndex((month) => Number(month.gmv) === peak);

  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
      <div className="flex h-52 flex-col justify-between text-right text-[13px] leading-none tabular-nums text-ink-muted" aria-hidden="true">
        {[max, max / 2, 0].map((tick) => (
          <span key={tick} className="first:-translate-y-1/2 last:translate-y-1/2">
            {formatETB(tick, { withSymbol: false, compact: true }).replace(/\.00$/, "")}
          </span>
        ))}
      </div>
      <div className="relative h-52 border-b border-ink-faint">
        <span className="absolute inset-x-0 top-0 h-px bg-line" />
        <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
        <ul className="absolute inset-0 flex">
          {months.map((month, index) => (
            <li key={month.month} className="h-full flex-1">
              <Tooltip>
                <TooltipTrigger
                  type="button"
                  aria-label={`${month.month}: ${formatETB(month.gmv)} from ${month.orders} orders`}
                  className="group flex size-full cursor-default flex-col items-center justify-end rounded-t-lg hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  {index === peakIndex ? (
                    <span className="mb-1 whitespace-nowrap text-[13px] font-semibold tabular-nums text-ink">
                      {formatETB(month.gmv, { withSymbol: false, compact: true }).replace(/\.00$/, "")}
                    </span>
                  ) : null}
                  <span
                    className="w-6 rounded-t bg-brand group-hover:bg-brand-dark"
                    style={{ height: `${(Number(month.gmv) / max) * 100}%` }}
                  />
                </TooltipTrigger>
                <TooltipContent>
                  <p className="font-semibold tabular-nums">{formatETB(month.gmv)}</p>
                  <p className="text-white/80">
                    {month.month}, {month.orders} order{month.orders === 1 ? "" : "s"}
                  </p>
                  <p className="tabular-nums text-white/80">Commission {formatETB(month.commission)}</p>
                </TooltipContent>
              </Tooltip>
            </li>
          ))}
        </ul>
      </div>
      <span />
      <div className="mt-2 flex text-center text-[13px] text-ink-muted" aria-hidden="true">
        {months.map((month) => (
          <span key={month.month} className="flex-1">
            {month.month.split(" ")[0]}
          </span>
        ))}
      </div>
    </div>
  );
}
