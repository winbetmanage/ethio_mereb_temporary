import type { Metadata } from "next";
import Link from "next/link";
import { IconFlag, IconRotate2, IconShieldCheck, IconWorldPin, IconZoomQuestion } from "@tabler/icons-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/shared/EmptyState";
import { CatalogFilters } from "@/components/storefront/CatalogFilters";
import { CategoryIcon } from "@/components/storefront/CategoryIcon";
import { Pagination } from "@/components/storefront/Pagination";
import { ProductCard } from "@/components/storefront/ProductCard";
import { PRIMARY_CATEGORIES } from "@/config/categories";
import {
  catalogPageHref,
  parseCatalogParams,
  toCatalogFilters,
  type SearchParamsRecord,
} from "@/lib/utils/catalog";
import { listCategories, listProducts } from "@/server/queries/catalog.queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Diaspora picks",
  description:
    "Ethiopian digital products and remote-friendly services that can be delivered to the diaspora anywhere in the world.",
};

const DIASPORA_CATEGORIES = PRIMARY_CATEGORIES.filter((category) => category.diasporaFriendly);

interface DiasporaPageProps {
  searchParams: Promise<SearchParamsRecord>;
}

export default async function DiasporaPage({ searchParams }: DiasporaPageProps) {
  const raw = await searchParams;
  const parsed = parseCatalogParams(raw, { forceDiaspora: true });
  const [categories, results] = await Promise.all([
    listCategories(),
    listProducts(toCatalogFilters(parsed)),
  ]);

  const hasFilters = Boolean(parsed.q || parsed.category || parsed.type || parsed.minPrice || parsed.maxPrice);

  return (
    <div className="em-page py-8 sm:py-10">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-line bg-white p-6 shadow-card sm:p-8">
        <div className="em-bg-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl">
            <Badge tone="gold">
              <IconFlag className="size-3" aria-hidden="true" />
              For Ethiopians abroad
            </Badge>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Diaspora-friendly products &amp; services
            </h1>
            <p className="mt-2 text-sm leading-6 text-ink-muted">
              Digital products and remote services that can be delivered wherever you are. Pay in ETB
              in birr to the account shown at checkout, and track every order through escrow from
              your buyer dashboard.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge tone="brand">
                <IconShieldCheck className="size-3" aria-hidden="true" />
                Escrow protected
              </Badge>
              <Badge tone="info">
                <IconWorldPin className="size-3" aria-hidden="true" />
                {DIASPORA_CATEGORIES.length} remote-friendly categories
              </Badge>
            </div>
          </div>
          <Button href="/help#diaspora" variant="outline">
            How diaspora orders work
          </Button>
        </div>
      </section>

      {/* Category chips */}
      <div className="mt-6 flex flex-wrap gap-2">
        {DIASPORA_CATEGORIES.map((category) => {
          const active = parsed.category === category.slug;
          return (
            <Link
              key={category.slug}
              href={
                active
                  ? catalogPageHref("/diaspora", { ...parsed, category: undefined }, 1, {
                      omitCategory: true,
                      omitDiaspora: true,
                    })
                  : catalogPageHref("/diaspora", { ...parsed, category: category.slug }, 1, {
                      omitDiaspora: true,
                    })
              }
              className={`focus-ring inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? "border-brand bg-brand text-white"
                  : "border-line bg-white text-ink-muted hover:border-brand/40 hover:text-brand-dark"
              }`}
              title={category.description}
            >
              <CategoryIcon name={category.icon} className="size-3.5" />
              {category.name}
            </Link>
          );
        })}
      </div>

      <div className="mt-5">
        <CatalogFilters
          categories={categories}
          current={{
            q: parsed.q,
            category: parsed.category,
            type: parsed.type,
            minPrice: parsed.minPrice,
            maxPrice: parsed.maxPrice,
            sort: parsed.sort,
            diasporaOnly: true,
          }}
          action="/diaspora"
        />
      </div>

      <p className="mt-6 text-sm text-ink-muted" aria-live="polite">
        {results.total > 0 ? (
          <>
            Showing{" "}
            <span className="font-semibold text-ink">
              {(results.page - 1) * results.pageSize + 1}–{Math.min(results.total, results.page * results.pageSize)}
            </span>{" "}
            of <span className="font-semibold text-ink">{results.total}</span> diaspora-friendly product
            {results.total === 1 ? "" : "s"}
          </>
        ) : (
          "No diaspora-friendly products found"
        )}
      </p>

      {results.items.length === 0 ? (
        <EmptyState
          className="mt-5"
          icon={IconZoomQuestion}
          title={hasFilters ? "No products match these filters" : "No diaspora picks yet"}
          description={
            hasFilters
              ? "Try clearing a filter to see more remote-friendly products."
              : "Diaspora-friendly listings will appear here as sellers publish them."
          }
          action={
            hasFilters ? (
              <Button href="/diaspora" variant="outline">
                <IconRotate2 className="size-4" aria-hidden="true" />
                Clear filters
              </Button>
            ) : (
              <Button href="/catalog" variant="outline">
                Browse full catalog
              </Button>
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
            hrefFor={(page) =>
              catalogPageHref("/diaspora", parsed, page, { omitDiaspora: true })
            }
          />
        </>
      )}
    </div>
  );
}
