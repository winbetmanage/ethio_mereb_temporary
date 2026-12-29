import { formatETB, type FormatEtbOptions } from "@/lib/utils/money";
import { cn } from "@/lib/utils/cn";

export interface CurrencyDisplayProps extends FormatEtbOptions {
  /** Amount as a decimal string ("1250.00") or number. */
  amount: string | number | { toString(): string };
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  /** Use the muted ink colour instead of the default strong ink colour. */
  muted?: boolean;
  className?: string;
}

const SIZE_CLASSES = {
  xs: "text-xs",
  sm: "text-sm",
  md: "text-base",
  lg: "text-xl",
  xl: "text-3xl sm:text-4xl",
} as const;

/** Tabular-figure ETB amount formatted through the shared decimal.js helper. */
export function CurrencyDisplay({
  amount,
  size = "md",
  muted = false,
  withSymbol = true,
  compact = false,
  signed = false,
  className,
}: CurrencyDisplayProps) {
  return (
    <span
      className={cn(
        "whitespace-nowrap font-semibold tabular-nums tracking-tight",
        muted ? "text-ink-muted" : "text-ink",
        SIZE_CLASSES[size],
        className,
      )}
    >
      {formatETB(amount, { withSymbol, compact, signed })}
    </span>
  );
}

export default CurrencyDisplay;
