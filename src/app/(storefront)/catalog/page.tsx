import type { Metadata } from "next";
import Link from "next/link";
import { IconRotate2, IconX, IconZoomQuestion } from "@tabler/icons-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/shared/EmptyState";
import { CatalogFilters } from "@/components/storefront/CatalogFilters";
import { Pagination } from "@/components/storefront/Pagination";
import { ProductCard } from "@/components/storefront/ProductCard";
import { PRODUCT_TYPES } from "@/config/marketplace";
import {
  buildCatalogQuery,
  catalogPageHref,
  parseCatalogParams,
  toCatalogFilters,
  type SearchParamsRecord,
} from "@/lib/utils/catalog";
import { listCategories, listProducts } from "@/server/queries/catalog.queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Browse the catalog",
  description:
    "Browse Ethiopian digital products, templates, design assets, website packs and fixed-scope services — all protected by escrow.",
};

interface CatalogPageProps {
  searchParams: Promise<SearchParamsRecord>;
}

export default async function CatalogPage({ searchParams }: CatalogPageProps) {
  const raw = await searchParams;
  const params = parseCatalogParams(raw);
  const [categories, results] = await Promise.all([
    listCategories(),
    listProducts(toCatalogFilters(params)),
  ]);

  const activeType = params.type
    ? PRODUCT_TYPES.find((type) => type.value === params.type)
    : undefined;
  const activeCategory = params.category
    ? categories.find((category) => category.slug === params.category)
    : undefined;

  const hasFilters = Boolean(
    params.q || params.category || params.type || params.minPrice || params.maxPrice || params.diasporaOnly,
  );
  const from = results.total === 0 ? 0 : (results.page - 1) * results.pageSize + 1;
  const to = Math.min(results.total, results.page * results.pageSize);

  return (
    <div className="em-page py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="em-eyebrow">Catalog</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Browse digital products &amp; service packs
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">
            Every listing comes from an approved Ethiopian seller and is protected by escrow.
          </p>
        </div>
        <Button href="/become-seller" variant="outline" size="sm">
          Sell on Ethiomereb
        </Button>
      </div>

      <div className="mt-6">
        <CatalogFilters
          categories={categories}
          current={{
            q: params.q,
            category: params.category,
            type: params.type,
            minPrice: params.minPrice,
            maxPrice: params.maxPrice,
            sort: params.sort,
            diasporaOnly: params.diasporaOnly,
          }}
          action="/catalog"
        />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-muted" aria-live="polite">
          {results.total > 0 ? (
            <>
              Showing <span className="font-semibold text-ink">{from}</span>–
              <span className="font-semibold text-ink">{to}</span> of{" "}
              <span className="font-semibold text-ink">{results.total}</span> product
              {results.total === 1 ? "" : "s"}
            </>
          ) : (
            "No products found"
          )}
        </p>

        {hasFilters ? (
          <div className="flex flex-wrap items-center gap-2">
            {params.q ? (
              <FilterChip
                label={`Search: “${params.q}”`}
                href={`/catalog${buildCatalogQuery({
                  category: params.category,
                  type: params.type,
                  minPrice: params.minPrice,
                  maxPrice: params.maxPrice,
                  sort: params.sort,
                  diasporaOnly: params.diasporaOnly,
                })}`}
              />
            ) : null}
            {activeCategory ? <Badge tone="brand">{activeCategory.name}</Badge> : null}
            {activeType ? <Badge tone="info">{activeType.label}</Badge> : null}
            {params.diasporaOnly ? <Badge tone="gold">Diaspora-friendly</Badge> : null}
            {params.minPrice || params.maxPrice ? (
              <Badge tone="neutral">
                ETB {params.minPrice ?? "0"} – {params.maxPrice ?? "any"}
              </Badge>
            ) : null}
            <Link
              href="/catalog"
              className="focus-ring inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-xs font-semibold text-ink-muted transition hover:text-danger"
            >
              <IconRotate2 className="size-3.5" aria-hidden="true" />
              Clear all
            </Link>
          </div>
        ) : null}
      </div>

      {results.items.length === 0 ? (
        <EmptyState
          className="mt-6"
          icon={IconZoomQuestion}
          title={hasFilters ? "No products match these filters" : "No products yet"}
          description={
            hasFilters
              ? "Try a different search term, widen your price range or clear a filter to see more listings."
              : "Approved listings will appear here as soon as sellers publish them. Check back soon or become a seller yourself."
          }
          action={
            hasFilters ? (
              <Button href="/catalog" variant="outline">
                <IconRotate2 className="size-4" aria-hidden="true" />
                Clear filters
              </Button>
            ) : (
              <Button href="/become-seller">Become a seller</Button>
            )
          }
        />
      ) : (
        <>
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {results.items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          <Pagination
            className="mt-10"
            page={results.page}
            totalPages={results.totalPages}
            hrefFor={(page) => catalogPageHref("/catalog", params, page)}
          />
        </>
      )}
    </div>
  );
}

function FilterChip({ label, href, hide }: { label: string; href: string; hide?: boolean }) {
  return (
    <Link
      href={href}
      className="focus-ring inline-flex items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink-muted transition hover:border-danger/30 hover:text-danger"
      title={hide ? "Remove this filter" : undefined}
    >
      {label}
      <IconX className="size-3" aria-hidden="true" />
    </Link>
  );
}
