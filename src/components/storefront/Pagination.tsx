import Link from "next/link";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { cn } from "@/lib/utils/cn";

export interface PaginationProps {
  page: number;
  totalPages: number;
  /** Build the href for a given page number (Server Component usage only). */
  hrefFor: (page: number) => string;
  className?: string;
}

/** Simple numbered pagination with previous / next controls. */
export function Pagination({ page, totalPages, hrefFor, className }: PaginationProps) {
  if (totalPages <= 1) return null;

  const current = Math.min(Math.max(1, page), totalPages);
  const pages: number[] = [];
  for (let index = 1; index <= totalPages; index += 1) {
    if (index === 1 || index === totalPages || Math.abs(index - current) <= 1) {
      pages.push(index);
    } else if (pages[pages.length - 1] !== -1) {
      pages.push(-1);
    }
  }

  const linkClass =
    "focus-ring inline-flex h-10 min-w-10 items-center justify-center gap-1 rounded-xl border px-3 text-sm font-medium transition";

  return (
    <nav aria-label="Pagination" className={cn("flex flex-wrap items-center justify-center gap-1.5", className)}>
      {current > 1 ? (
        <Link href={hrefFor(current - 1)} className={cn(linkClass, "border-line bg-white text-ink hover:border-brand/40")}>
          <IconChevronLeft className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">Previous</span>
        </Link>
      ) : (
        <span className={cn(linkClass, "cursor-not-allowed border-line bg-surface-muted text-ink-faint")}>
          <IconChevronLeft className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">Previous</span>
        </span>
      )}

      {pages.map((item, index) =>
        item === -1 ? (
          <span key={`gap-${index}`} className="px-1.5 text-ink-faint" aria-hidden="true">
            …
          </span>
        ) : item === current ? (
          <span
            key={item}
            aria-current="page"
            className="inline-flex h-10 min-w-10 items-center justify-center rounded-xl border border-brand bg-brand px-3 text-sm font-bold text-white"
          >
            {item}
          </span>
        ) : (
          <Link
            key={item}
            href={hrefFor(item)}
            className={cn(linkClass, "border-line bg-white text-ink hover:border-brand/40 hover:text-brand-dark")}
          >
            {item}
          </Link>
        ),
      )}

      {current < totalPages ? (
        <Link href={hrefFor(current + 1)} className={cn(linkClass, "border-line bg-white text-ink hover:border-brand/40")}>
          <span className="hidden sm:inline">Next</span>
          <IconChevronRight className="size-4" aria-hidden="true" />
        </Link>
      ) : (
        <span className={cn(linkClass, "cursor-not-allowed border-line bg-surface-muted text-ink-faint")}>
          <span className="hidden sm:inline">Next</span>
          <IconChevronRight className="size-4" aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}

export default Pagination;
