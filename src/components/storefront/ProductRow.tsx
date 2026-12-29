import Link from "next/link";
import { IconArrowRight } from "@tabler/icons-react";
import { cn } from "@/lib/utils/cn";
import type { ProductCardData } from "@/types";
import { ProductCard } from "./ProductCard";

export interface ProductRowProps {
  title: string;
  subtitle?: string;
  /** Optional "View all" destination. */
  href?: string;
  hrefLabel?: string;
  products: ProductCardData[];
  /** Hide the whole section when there are no products (default true). */
  hideWhenEmpty?: boolean;
  className?: string;
  id?: string;
}

/** A titled responsive grid of product cards used on the home and landing pages. */
export function ProductRow({
  title,
  subtitle,
  href,
  hrefLabel = "View all",
  products,
  hideWhenEmpty = true,
  className,
  id,
}: ProductRowProps) {
  if (products.length === 0 && hideWhenEmpty) return null;

  return (
    <section id={id} className={cn("scroll-mt-24", className)}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="em-section-title">{title}</h2>
          {subtitle ? <p className="mt-1 text-sm text-ink-muted">{subtitle}</p> : null}
        </div>
        {href ? (
          <Link
            href={href}
            className="focus-ring inline-flex items-center gap-1 rounded-lg text-sm font-semibold text-brand-dark transition hover:gap-2"
          >
            {hrefLabel}
            <IconArrowRight className="size-4" aria-hidden="true" />
          </Link>
        ) : null}
      </div>

      {products.length === 0 ? (
        <p className="mt-5 rounded-2xl border border-dashed border-line bg-white px-5 py-8 text-center text-sm text-ink-muted">
          Nothing here yet — check back soon.
        </p>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
}

export default ProductRow;
