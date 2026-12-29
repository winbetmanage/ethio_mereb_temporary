import Link from "next/link";
import { IconAdjustmentsHorizontal, IconRotate2 } from "@tabler/icons-react";
import { PRODUCT_TYPES } from "@/config/marketplace";
import { Button } from "@/components/ui/Button";
import type { CatalogFilters as CatalogFiltersValue, CategorySummary, ProductType } from "@/types";

export interface CatalogFiltersProps {
  categories: Pick<CategorySummary, "slug" | "name" | "productCount">[];
  current: {
    q?: string;
    category?: string;
    type?: ProductType;
    minPrice?: string;
    maxPrice?: string;
    sort?: NonNullable<CatalogFiltersValue["sort"]>;
    diasporaOnly?: boolean;
  };
  /** Form action URL (defaults to /catalog). */
  action?: string;
  /** Hide the category select (e.g. on /category/[slug]). */
  hideCategory?: boolean;
  /** Keep the search input (default true). */
  showSearch?: boolean;
  className?: string;
}

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "popular", label: "Most popular" },
  { value: "rating", label: "Top rated" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
] as const;

/** Plain GET filter form — works without JavaScript and keeps filter URLs shareable. */
export function CatalogFilters({
  categories,
  current,
  action = "/catalog",
  hideCategory = false,
  showSearch = true,
  className,
}: CatalogFiltersProps) {
  return (
    <form
      action={action}
      method="get"
      className={className}
      aria-label="Filter products"
    >
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-white p-4 shadow-card">
        {showSearch ? (
          <div className="min-w-[200px] flex-1">
            <label htmlFor="catalog-q" className="em-label">
              Search
            </label>
            <input
              id="catalog-q"
              name="q"
              type="search"
              defaultValue={current.q ?? ""}
              placeholder="Titles, categories, sellers…"
              className="em-input"
            />
          </div>
        ) : null}

        {!hideCategory ? (
          <div className="w-full sm:w-52">
            <label htmlFor="catalog-category" className="em-label">
              Category
            </label>
            <select
              id="catalog-category"
              name="category"
              defaultValue={current.category ?? ""}
              className="em-select"
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.name} ({category.productCount})
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="w-full sm:w-44">
          <label htmlFor="catalog-type" className="em-label">
            Product type
          </label>
          <select id="catalog-type" name="type" defaultValue={current.type ?? ""} className="em-select">
            <option value="">All types</option>
            {PRODUCT_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        </div>

        <div className="w-[calc(50%-0.375rem)] sm:w-28">
          <label htmlFor="catalog-min" className="em-label">
            Min ETB
          </label>
          <input
            id="catalog-min"
            name="minPrice"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            defaultValue={current.minPrice ?? ""}
            placeholder="0"
            className="em-input"
          />
        </div>
        <div className="w-[calc(50%-0.375rem)] sm:w-28">
          <label htmlFor="catalog-max" className="em-label">
            Max ETB
          </label>
          <input
            id="catalog-max"
            name="maxPrice"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            defaultValue={current.maxPrice ?? ""}
            placeholder="Any"
            className="em-input"
          />
        </div>

        <div className="w-full sm:w-44">
          <label htmlFor="catalog-sort" className="em-label">
            Sort by
          </label>
          <select id="catalog-sort" name="sort" defaultValue={current.sort ?? "newest"} className="em-select">
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <label className="flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface-muted/50 px-3 text-sm text-ink">
          <input
            type="checkbox"
            name="diaspora"
            value="1"
            defaultChecked={current.diasporaOnly === true}
            className="size-4 rounded border-line text-brand focus:ring-brand/40"
          />
          Diaspora-friendly
        </label>

        <div className="flex items-center gap-2">
          <Button type="submit" size="md">
            <IconAdjustmentsHorizontal className="size-4" aria-hidden="true" />
            Apply
          </Button>
          <Link
            href={action}
            className="focus-ring inline-flex h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-ink-muted transition hover:bg-surface-muted hover:text-ink"
          >
            <IconRotate2 className="size-4" aria-hidden="true" />
            Reset
          </Link>
        </div>
      </div>
    </form>
  );
}

export default CatalogFilters;
