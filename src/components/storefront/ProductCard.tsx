import Link from "next/link";
import { IconClock, IconDownload, IconRosetteDiscountCheck, IconShieldCheck } from "@tabler/icons-react";
import { Badge } from "@/components/ui/Badge";
import { Stars } from "@/components/ui/Stars";
import { formatETB } from "@/lib/utils/money";
import { PRODUCT_TYPE_META, formatDate } from "@/lib/utils/badges";
import { coverFit } from "@/lib/utils/cover";
import { cn } from "@/lib/utils/cn";
import type { ProductCardData } from "@/types";
import { CategoryIcon } from "./CategoryIcon";

export interface ProductCardProps {
  product: ProductCardData;
  className?: string;
}

/** Storefront product card (server-safe). */
export function ProductCard({ product, className }: ProductCardProps) {
  const typeMeta = PRODUCT_TYPE_META[product.type];
  const hasDiscount =
    product.compareAtPrice !== null && Number(product.compareAtPrice) > Number(product.price);
  const href = `/product/${product.slug}`;

  return (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-lift",
        className,
      )}
    >
      <Link href={href} className="focus-ring relative block aspect-[16/10] overflow-hidden bg-brand-light/50" aria-label={product.title}>
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.imageUrl}
            alt={product.title}
            loading="lazy"
            className={cn("size-full transition duration-300 group-hover:scale-[1.03]", coverFit(product.imageUrl))}
          />
        ) : (
          <span className="flex size-full items-center justify-center bg-gradient-to-br from-brand-light via-white to-accent-soft text-brand-dark">
            <CategoryIcon name={null} className="size-10 opacity-60" />
          </span>
        )}
        <span className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge tone={typeMeta.tone} className="bg-white/95 shadow-sm backdrop-blur">
            {typeMeta.instantDelivery ? (
              <IconDownload className="size-3" aria-hidden="true" />
            ) : (
              <IconClock className="size-3" aria-hidden="true" />
            )}
            {typeMeta.shortLabel}
          </Badge>
          {product.isFeatured ? (
            <Badge tone="gold" className="bg-white/95 shadow-sm backdrop-blur">
              Featured
            </Badge>
          ) : null}
        </span>
        {hasDiscount && product.compareAtPrice ? (
          <span className="absolute right-3 top-3 rounded-full bg-danger px-2 py-0.5 text-[11px] font-bold text-white shadow-sm">
            Save {formatETB(Number(product.compareAtPrice) - Number(product.price), { withSymbol: false })}
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
          {product.categoryName}
        </p>
        <h3 className="mt-1.5 line-clamp-2 text-sm font-semibold leading-5 text-ink">
          <Link href={href} className="focus-ring rounded transition group-hover:text-brand-dark">
            {product.title}
          </Link>
        </h3>

        <div className="mt-2 flex items-center gap-1.5 text-xs text-ink-muted">
          <Link
            href={`/seller/${product.sellerId}`}
            className="focus-ring inline-flex min-w-0 items-center gap-1 rounded font-medium text-ink-muted transition hover:text-brand-dark"
          >
            <span className="truncate">{product.sellerName}</span>
            {product.sellerVerified ? (
              <IconRosetteDiscountCheck className="size-3.5 shrink-0 text-brand" aria-label="Verified seller" />
            ) : null}
          </Link>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          {product.ratingCount > 0 ? (
            <Stars value={product.ratingAvg} count={product.ratingCount} size="sm" />
          ) : (
            <span className="text-xs text-ink-faint">New listing</span>
          )}
          <span className="text-[11px] text-ink-faint">{product.salesCount} sold</span>
        </div>

        <div className="mt-3 flex items-end justify-between gap-2 border-t border-line/70 pt-3">
          <div>
            <p className="text-base font-bold tabular-nums tracking-tight text-ink">
              {formatETB(product.price)}
            </p>
            {hasDiscount && product.compareAtPrice ? (
              <p className="text-xs text-ink-faint line-through tabular-nums">
                {formatETB(product.compareAtPrice)}
              </p>
            ) : null}
          </div>
          <p className="flex items-center gap-1 text-right text-[11px] leading-4 text-ink-muted">
            {product.type === "DIGITAL_DOWNLOAD" ? (
              <>
                <IconShieldCheck className="size-3.5 shrink-0 text-brand" aria-hidden="true" />
                Instant after payment
              </>
            ) : product.type === "PREORDER" && product.preorderReleaseDate ? (
              <>Releases {formatDate(product.preorderReleaseDate)}</>
            ) : product.deliveryDays ? (
              <>
                <IconClock className="size-3.5 shrink-0 text-ink-faint" aria-hidden="true" />
                {product.deliveryDays}-day delivery
              </>
            ) : (
              "Escrow protected"
            )}
          </p>
        </div>
      </div>
    </article>
  );
}

export default ProductCard;
