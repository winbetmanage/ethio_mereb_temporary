import type { Metadata } from "next";
import Link from "next/link";
import { IconInfoCircle, IconPackages } from "@tabler/icons-react";
import { ProductModerationCard } from "@/components/admin/ProductModerationCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/Button";
import { requireRole } from "@/lib/auth/guards";
import { PRODUCT_STATUS_META } from "@/lib/utils/badges";
import { firstParam, type SearchParamsRecord } from "@/lib/utils/catalog";
import { cn } from "@/lib/utils/cn";
import { listProductQueue } from "@/server/queries/admin.queries";
import type { ProductStatus } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Products",
  description: "Review new and edited Ethiomereb listings before they go live in the catalog.",
};

const STATUS_TABS: { value: ProductStatus | "ALL"; label: string }[] = [
  { value: "PENDING_REVIEW", label: PRODUCT_STATUS_META.PENDING_REVIEW.label },
  { value: "APPROVED", label: PRODUCT_STATUS_META.APPROVED.label },
  { value: "CHANGES_REQUESTED", label: PRODUCT_STATUS_META.CHANGES_REQUESTED.label },
  { value: "REJECTED", label: PRODUCT_STATUS_META.REJECTED.label },
  { value: "SUSPENDED", label: PRODUCT_STATUS_META.SUSPENDED.label },
  { value: "DRAFT", label: PRODUCT_STATUS_META.DRAFT.label },
  { value: "ALL", label: "All listings" },
];

interface AdminProductsPageProps {
  searchParams: Promise<SearchParamsRecord>;
}

export default async function AdminProductsPage({ searchParams }: AdminProductsPageProps) {
  await requireRole("ADMIN", "/admin/products");
  const raw = await searchParams;
  const statusRaw = firstParam(raw.status);
  const status: ProductStatus | "ALL" =
    statusRaw &&
    (statusRaw === "ALL" || statusRaw in PRODUCT_STATUS_META)
      ? (statusRaw as ProductStatus | "ALL")
      : "PENDING_REVIEW";

  const products = await listProductQueue(status === "ALL" ? undefined : status, 60);
  const activeTab = STATUS_TABS.find((tab) => tab.value === status) ?? STATUS_TABS[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="em-eyebrow">Moderation</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Product review
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">
            Check every listing&apos;s description, scope, deliverables, media and files before it
            goes live. Approved products appear in the catalog immediately.
          </p>
        </div>
        <Button href="/admin/reports" variant="outline" size="sm">
          Reported listings
        </Button>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-brand/20 bg-brand-light/50 px-4 py-3.5 text-xs leading-5 text-brand-dark">
        <IconInfoCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          <strong className="font-semibold">Moderation checklist:</strong> the title and
          description match the files, fixed-scope items state exactly what is included, prices are
          at least ETB 49, no prohibited or counterfeit content, and contact details are not used
          to move buyers off-platform.
        </p>
      </div>

      {/* Status tabs */}
      <nav aria-label="Filter products by status" className="scrollbar-none -mx-1 overflow-x-auto">
        <ul className="flex min-w-max items-center gap-1.5 px-1">
          {STATUS_TABS.map((tab) => {
            const active = tab.value === status;
            return (
              <li key={tab.value}>
                <Link
                  href={
                    tab.value === "PENDING_REVIEW"
                      ? "/admin/products"
                      : `/admin/products?status=${tab.value}`
                  }
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "focus-ring inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
                    active
                      ? "border-brand bg-brand text-white shadow-sm"
                      : "border-line bg-white text-ink-muted hover:border-brand/40 hover:text-brand-dark",
                  )}
                >
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {products.length === 0 ? (
        <EmptyState
          icon={IconPackages}
          title={
            status === "PENDING_REVIEW"
              ? "No listings waiting for review"
              : `No listings under “${activeTab.label}”`
          }
          description={
            status === "PENDING_REVIEW"
              ? "When a seller submits a new or edited product, it will appear here for approval. The queue is clear."
              : "Try another tab to see other listings."
          }
          action={
            status === "PENDING_REVIEW" ? (
              <Button href="/admin/products?status=ALL" variant="outline">
                View all listings
              </Button>
            ) : (
              <Button href="/admin/products" variant="outline">
                Back to review queue
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          <p className="text-xs font-medium text-ink-muted">
            {products.length} listing{products.length === 1 ? "" : "s"} ·{" "}
            {activeTab.label.toLowerCase()}
          </p>
          {products.map((product) => (
            <ProductModerationCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
