import type { Metadata } from "next";
import Link from "next/link";
import {
  IconAlertCircle,
  IconArrowRight,
  IconCircleCheck,
  IconExternalLink,
  IconPackage,
  IconPencil,
  IconStar,
} from "@tabler/icons-react";
import { AddProductButton } from "@/components/seller/AddProductButton";
import { CoverPicker } from "@/components/seller/CoverPicker";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { requireSeller } from "@/lib/auth/guards";
import { formatDate, formatDateTime, PRODUCT_STATUS_META } from "@/lib/utils/badges";
import { firstParam, type SearchParamsRecord } from "@/lib/utils/catalog";
import { coverFit } from "@/lib/utils/cover";
import { cn } from "@/lib/utils/cn";
import { formatETB } from "@/lib/utils/money";
import { listSellerProducts } from "@/server/queries/seller.queries";
import type { ProductStatus } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My products",
  description: "Manage your Ethiomereb listings: drafts, pending review, live products and changes requested.",
};

const STATUS_TABS: { value: ProductStatus | "ALL"; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "APPROVED", label: PRODUCT_STATUS_META.APPROVED.label },
  { value: "PENDING_REVIEW", label: PRODUCT_STATUS_META.PENDING_REVIEW.label },
  { value: "DRAFT", label: PRODUCT_STATUS_META.DRAFT.label },
  { value: "CHANGES_REQUESTED", label: PRODUCT_STATUS_META.CHANGES_REQUESTED.label },
  { value: "REJECTED", label: PRODUCT_STATUS_META.REJECTED.label },
  { value: "ARCHIVED", label: PRODUCT_STATUS_META.ARCHIVED.label },
  { value: "SUSPENDED", label: PRODUCT_STATUS_META.SUSPENDED.label },
];

interface SellerProductsPageProps {
  searchParams: Promise<SearchParamsRecord>;
}

export default async function SellerProductsPage({ searchParams }: SellerProductsPageProps) {
  const session = await requireSeller();
  const approved = session.sellerStatus === "APPROVED";
  const raw = await searchParams;
  const products = await listSellerProducts(session.sellerId);

  const saved = firstParam(raw.saved);
  const statusRaw = firstParam(raw.status);
  const status: ProductStatus | "ALL" =
    statusRaw && statusRaw !== "ALL" && statusRaw in PRODUCT_STATUS_META
      ? (statusRaw as ProductStatus)
      : "ALL";

  const counts = new Map<string, number>();
  for (const product of products) {
    counts.set(product.status, (counts.get(product.status) ?? 0) + 1);
  }
  const visible = status === "ALL" ? products : products.filter((product) => product.status === status);
  const tabs = STATUS_TABS.filter(
    (tab) => tab.value === "ALL" || (counts.get(tab.value) ?? 0) > 0 || tab.value === status,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            My products
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {products.length === 0
              ? "List digital downloads, service packs, website packs and preorders."
              : `${products.length} listing${products.length === 1 ? "" : "s"} — new and edited products are reviewed by an admin before going live.`}
          </p>
        </div>
        <AddProductButton approved={approved} />
      </div>

      {saved === "submitted" ? (
        <div className="flex items-start gap-3 rounded-2xl border border-brand/25 bg-brand-light/70 px-4 py-3.5 text-sm text-brand-dark">
          <IconCircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">Product submitted for review</p>
            <p className="mt-0.5 text-xs leading-5">
              An admin will check your listing details and files. Most products are reviewed within
              one business day — you&apos;ll see the status change here.
            </p>
          </div>
        </div>
      ) : saved === "draft" ? (
        <div className="flex items-start gap-3 rounded-2xl border border-line bg-white px-4 py-3.5 text-sm text-ink shadow-card">
          <IconCircleCheck className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden="true" />
          <div>
            <p className="font-bold">Draft saved</p>
            <p className="mt-0.5 text-xs leading-5 text-ink-muted">
              Only you can see drafts. Open the product and submit it when you&apos;re ready for
              review.
            </p>
          </div>
        </div>
      ) : null}

      {/* Status tabs */}
      {products.length > 0 ? (
        <nav aria-label="Filter products by status" className="scrollbar-none -mx-1 overflow-x-auto">
          <ul className="flex min-w-max items-center gap-1.5 px-1">
            {tabs.map((tab) => {
              const active = tab.value === status;
              const count = tab.value === "ALL" ? products.length : (counts.get(tab.value) ?? 0);
              return (
                <li key={tab.value}>
                  <Link
                    href={tab.value === "ALL" ? "/seller-dashboard/products" : `/seller-dashboard/products?status=${tab.value}`}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "focus-ring inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
                      active
                        ? "border-brand bg-brand text-white shadow-sm"
                        : "border-line bg-white text-ink-muted hover:border-brand/40 hover:text-brand-dark",
                    )}
                  >
                    {tab.label}
                    <span
                      className={cn(
                        "rounded-full px-1.5 text-[10px] tabular-nums",
                        active ? "bg-white/20 text-white" : "bg-surface-muted text-ink-muted",
                      )}
                    >
                      {count}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}

      {products.length === 0 ? (
        <EmptyState
          icon={IconPackage}
          title="No products yet"
          description="Create your first listing. Choose a digital download, a fixed-scope service pack, a website pack or a preorder — listing is free."
          action={
            <AddProductButton approved={approved} label="Add your first product" size="lg" />
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={IconPackage}
          title={`No products are “${STATUS_TABS.find((tab) => tab.value === status)?.label ?? status}”`}
          description="Try another status tab to see your other listings."
          action={
            <Button href="/seller-dashboard/products" variant="outline">
              View all products
            </Button>
          }
          compact
        />
      ) : (
        <ul className="space-y-4">
          {visible.map((product) => {
            const needsAttention =
              product.status === "CHANGES_REQUESTED" || product.status === "REJECTED";
            return (
              <li key={product.id} className="em-card overflow-hidden">
                <div className="flex flex-col gap-4 p-4 sm:flex-row sm:p-5">
                  <Link
                    href={`/seller-dashboard/products/${product.id}/edit`}
                    className="focus-ring relative flex h-32 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-brand-light/40 text-brand-dark sm:h-24 sm:w-32"
                    aria-label={`Edit ${product.title}`}
                  >
                    {product.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={product.imageUrl} alt="" className={cn("size-full", coverFit(product.imageUrl))} />
                    ) : (
                      <IconPackage className="size-6" aria-hidden="true" />
                    )}
                  </Link>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge kind="product" status={product.status} />
                      <StatusBadge
                        kind="productType"
                        status={product.type}
                        label={undefined}
                        dot={false}
                      />
                      {product.status === "PENDING_REVIEW" && product.submittedAt ? (
                        <span className="text-[11px] text-ink-faint">
                          Submitted {formatDate(product.submittedAt)}
                        </span>
                      ) : null}
                    </div>
                    <h2 className="mt-1.5 line-clamp-1 text-base font-bold text-ink">
                      {product.title}
                    </h2>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted">
                      <span>{product.categoryName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-ink">{formatETB(product.price)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {product.salesCount} sale{product.salesCount === 1 ? "" : "s"}
                      </span>
                      {product.ratingCount > 0 ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <IconStar className="size-3 fill-accent text-accent" aria-hidden="true" />
                            {product.ratingAvg.toFixed(1)} ({product.ratingCount})
                          </span>
                        </>
                      ) : null}
                    </p>
                    <p className="mt-1 text-[11px] text-ink-faint">
                      Updated {formatDateTime(product.updatedAt)}
                    </p>

                    {needsAttention && product.reviewNotes ? (
                      <div
                        className={cn(
                          "mt-3 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-5",
                          product.status === "REJECTED"
                            ? "border-danger/25 bg-danger-soft text-danger"
                            : "border-accent/30 bg-accent-soft text-accent-dark",
                        )}
                      >
                        <IconAlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        <div>
                          <p className="font-semibold">
                            {product.status === "REJECTED" ? "Rejected by reviewer" : "Changes requested by reviewer"}
                          </p>
                          <p className="mt-0.5 whitespace-pre-line">{product.reviewNotes}</p>
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-stretch">
                    {approved ? (
                      <Button href={`/seller-dashboard/products/${product.id}/edit`} size="sm">
                        <IconPencil className="size-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                    ) : null}
                    {approved && product.status !== "SUSPENDED" && product.status !== "ARCHIVED" ? (
                      <CoverPicker variant="button" url={product.imageUrl} productId={product.id} />
                    ) : null}
                    {product.status === "APPROVED" ? (
                      <Link
                        href={`/product/${product.slug}`}
                        className="focus-ring inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-3.5 text-sm font-semibold text-ink shadow-sm transition hover:border-brand/40 hover:text-brand-dark"
                      >
                        <IconExternalLink className="size-3.5" aria-hidden="true" />
                        View live
                      </Link>
                    ) : product.status === "CHANGES_REQUESTED" ? (
                      <Badge tone="accent">
                        Resubmit
                        <IconArrowRight className="size-3" aria-hidden="true" />
                      </Badge>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
