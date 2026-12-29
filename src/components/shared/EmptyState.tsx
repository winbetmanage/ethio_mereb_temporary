import { IconInbox, type TablerIcon } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface EmptyStateProps {
  icon?: TablerIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  /** Compact variant for inside cards / sidebar panels. */
  compact?: boolean;
}

/** Friendly empty state used when lists have no rows yet. */
export function EmptyState({
  icon: Icon = IconInbox,
  title,
  description,
  action,
  className,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-white text-center",
        compact ? "px-5 py-8" : "px-6 py-14",
        className,
      )}
    >
      <span
        className={cn(
          "flex items-center justify-center rounded-2xl bg-brand-light text-brand-dark",
          compact ? "size-10" : "size-12",
        )}
        aria-hidden="true"
      >
        <Icon className={compact ? "size-5" : "size-6"} />
      </span>
      <h3 className={cn("font-semibold text-ink", compact ? "mt-3 text-sm" : "mt-4 text-base")}>
        {title}
      </h3>
      {description ? (
        <p className={cn("max-w-md text-ink-muted", compact ? "mt-1 text-xs leading-5" : "mt-1.5 text-sm leading-6")}>
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export default EmptyState;
