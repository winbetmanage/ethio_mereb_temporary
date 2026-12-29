import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import type { Tone } from "@/lib/utils/badges";

const TONE_CLASSES: Record<Tone, string> = {
  brand: "border-brand/20 bg-brand-light text-brand-dark",
  success: "border-brand/20 bg-brand-light text-brand-dark",
  warning: "border-accent/30 bg-accent-soft text-accent-dark",
  accent: "border-accent/30 bg-accent-soft text-accent-dark",
  danger: "border-danger/20 bg-danger-soft text-danger",
  info: "border-sky-200 bg-sky-50 text-sky-700",
  neutral: "border-line bg-surface-muted text-ink-muted",
  gold: "border-gold/30 bg-gold-soft text-gold-deep",
};

export interface BadgeProps {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  /** Small leading status dot. */
  dot?: boolean;
}

/** Compact status / label pill used across the storefront and dashboards. */
export function Badge({ tone = "neutral", children, className, dot = false }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {dot ? <span className="size-1.5 rounded-full bg-current" aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

export default Badge;
