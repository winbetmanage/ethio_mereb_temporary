import { IconStar } from "@tabler/icons-react";
import { cn } from "@/lib/utils/cn";

export interface StarsProps {
  /** Rating from 0 to 5 (fractional values are rounded to the nearest star). */
  value: number;
  /** Number of reviews; renders "(12)" next to the stars. */
  count?: number;
  size?: "sm" | "md" | "lg";
  /** Show the numeric value (e.g. "4.8") before the count. */
  showValue?: boolean;
  className?: string;
}

const SIZES = { sm: 14, md: 16, lg: 20 } as const;

/** Read-only 1–5 star rating display. */
export function Stars({ value, count, size = "sm", showValue = false, className }: StarsProps) {
  const clamped = Math.max(0, Math.min(5, Number.isFinite(value) ? value : 0));
  const rounded = Math.round(clamped);
  const px = SIZES[size];
  const label = `Rated ${clamped.toFixed(1)} out of 5${count !== undefined ? ` from ${count} review${count === 1 ? "" : "s"}` : ""}`;

  return (
    <span className={cn("inline-flex items-center gap-1.5", className)} aria-label={label}>
      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((index) => (
          <IconStar
            key={index}
            width={px}
            height={px}
            stroke={1.75}
            className={index <= rounded ? "fill-accent text-accent" : "fill-transparent text-line"}
          />
        ))}
      </span>
      {showValue || count !== undefined ? (
        <span className="text-xs font-medium text-ink-muted" aria-hidden="true">
          {showValue && clamped > 0 ? clamped.toFixed(1) : null}
          {showValue && clamped > 0 && count !== undefined ? " · " : null}
          {count !== undefined ? `(${count})` : null}
        </span>
      ) : null}
    </span>
  );
}

export default Stars;
