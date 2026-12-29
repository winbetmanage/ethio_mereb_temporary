import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IconChevronRight, IconRotate2, IconZoomQuestion } from "@tabler/icons-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/shared/EmptyState";
import { CatalogFilters } from "@/components/storefront/CatalogFilters";
import { CategoryIcon } from "@/components/storefront/CategoryIcon";
import { Pagination } from "@/components/storefront/Pagination";
import { ProductCard } from "@/components/storefront/ProductCard";
import {
  catalogPageHref,
  parseCatalogParams,
  toCatalogFilters,
  type SearchParamsRecord,
} from "@/lib/utils/catalog";
import {
  getCategoryBySlug,
  listCategories,
  listProducts,
} from "@/server/queries/catalog.queries";

export const dynamic = "force-dynamic";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParamsRecord>;
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) return { title: "Category not found" };
  return {
    title: category.name,
    description: category.description ?? `Browse ${category.name} on Ethiomereb.`,
  };
}

export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const [{ slug }, raw] = await Promise.all([params, searchParams]);
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();

  const parsed = parseCatalogParams(raw, { lockCategory: category.slug });
  const [categories, results] = await Promise.all([
    listCategories(),
    listProducts(toCatalogFilters(parsed)),
  ]);

  const hasFilters = Boolean(
    parsed.q || parsed.type || parsed.minPrice || parsed.maxPrice || parsed.diasporaOnly,
  );

  return (
    <div className="em-page py-8 sm:py-10">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
        <Link href="/" className="hover:text-brand-dark">
          Home
        </Link>
        <IconChevronRight className="size-3.5" aria-hidden="true" />
        <Link href="/catalog" className="hover:text-brand-dark">
          Catalog
        </Link>
        <IconChevronRight className="size-3.5" aria-hidden="true" />
        <span className="font-medium text-ink">{category.name}</span>
      </nav>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand-light text-brand-dark">
            <CategoryIcon name={category.icon} className="size-7" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{category.name}</h1>
            {category.description ? (
              <p className="mt-1.5 max-w-2xl text-sm leading-6 text-ink-muted">{category.description}</p>
            ) : null}
            <p className="mt-2 text-xs font-medium text-ink-faint">
              {category.productCount} live product{category.productCount === 1 ? "" : "s"} · escrow protected
            </p>
          </div>
        </div>
        <Button href="/catalog" variant="outline" size="sm">
          All categories
        </Button>
      </header>

      <div className="mt-6">
        <CatalogFilters
          categories={categories}
          current={{
            q: parsed.q,
            type: parsed.type,
            minPrice: parsed.minPrice,
            maxPrice: parsed.maxPrice,
            sort: parsed.sort,
            diasporaOnly: parsed.diasporaOnly,
          }}
          action={`/category/${category.slug}`}
          hideCategory
        />
      </div>

      <p className="mt-6 text-sm text-ink-muted" aria-live="polite">
        {results.total > 0 ? (
          <>
            Showing{" "}
            <span className="font-semibold text-ink">
              {(results.page - 1) * results.pageSize + 1}–{Math.min(results.total, results.page * results.pageSize)}
            </span>{" "}
            of <span className="font-semibold text-ink">{results.total}</span> product
            {results.total === 1 ? "" : "s"}
          </>
        ) : (
          "No products found"
        )}
      </p>

      {results.items.length === 0 ? (
        <EmptyState
          className="mt-5"
          icon={IconZoomQuestion}
          title={hasFilters ? "No products match these filters" : `No ${category.name.toLowerCase()} listings yet`}
          description={
            hasFilters
              ? "Try removing a filter or widening your price range."
              : "Be the first seller to publish in this category — listings are free."
          }
          action={
            hasFilters ? (
              <Button href={`/category/${category.slug}`} variant="outline">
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
            hrefFor={(page) =>
              catalogPageHref(`/category/${category.slug}`, parsed, page, { omitCategory: true })
            }
          />
        </>
      )}
    </div>
  );
}
