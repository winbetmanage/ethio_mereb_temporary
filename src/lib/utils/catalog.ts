/**
 * URL ↔ catalog filter helpers shared by the storefront listing pages.
 * Pure functions, safe in Server and Client Components.
 */
import { CATEGORY_SLUGS, PRIMARY_CATEGORIES } from "@/config/categories";
import { PRODUCT_TYPE_VALUES } from "@/config/marketplace";
import type { CatalogFilters, ProductType } from "@/types";

export type SearchParamsRecord = Record<string, string | string[] | undefined>;

export const CATALOG_SORT_VALUES = ["newest", "popular", "rating", "price_asc", "price_desc"] as const;
export type CatalogSort = (typeof CATALOG_SORT_VALUES)[number];
export const DEFAULT_CATALOG_SORT: CatalogSort = "newest";
export const CATALOG_PAGE_SIZE = 12;

export const DIASPORA_CATEGORY_SLUGS: string[] = PRIMARY_CATEGORIES.filter(
  (category) => category.diasporaFriendly,
).map((category) => category.slug);

/** First value of a Next.js search param (which may be an array). */
export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function isCategorySlug(value: string): boolean {
  return (CATEGORY_SLUGS as readonly string[]).includes(value);
}

function isProductType(value: string): value is ProductType {
  return (PRODUCT_TYPE_VALUES as readonly string[]).includes(value);
}

function parsePriceBound(value: string | undefined, max = 10_000_000): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(trimmed)) return undefined;
  const numeric = Number(trimmed);
  if (!Number.isFinite(numeric) || numeric < 0 || numeric > max) return undefined;
  return trimmed;
}

export interface ParsedCatalogParams {
  q?: string;
  category?: string;
  type?: ProductType;
  minPrice?: string;
  maxPrice?: string;
  sort: CatalogSort;
  diasporaOnly: boolean;
  page: number;
}

export interface ParseCatalogOptions {
  /** Fixed category for /category/[slug] pages (ignores any `category` query value). */
  lockCategory?: string;
  /** Force the diaspora-friendly scope (used by /diaspora). */
  forceDiaspora?: boolean;
}

/** Validate + clamp untrusted searchParams into a safe CatalogFilters shape. */
export function parseCatalogParams(
  raw: SearchParamsRecord,
  options: ParseCatalogOptions = {},
): ParsedCatalogParams {
  const qRaw = firstParam(raw.q)?.trim();
  const q = qRaw ? qRaw.slice(0, 120) : undefined;

  let category = options.lockCategory;
  if (!category) {
    const categoryRaw = firstParam(raw.category);
    if (categoryRaw && isCategorySlug(categoryRaw)) category = categoryRaw;
  }

  const typeRaw = firstParam(raw.type);
  const type = typeRaw && isProductType(typeRaw) ? typeRaw : undefined;

  let minPrice = parsePriceBound(firstParam(raw.minPrice));
  let maxPrice = parsePriceBound(firstParam(raw.maxPrice));
  if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
  }

  const sortRaw = firstParam(raw.sort);
  const sort: CatalogSort =
    sortRaw && (CATALOG_SORT_VALUES as readonly string[]).includes(sortRaw)
      ? (sortRaw as CatalogSort)
      : DEFAULT_CATALOG_SORT;

  const diasporaParam = firstParam(raw.diaspora);
  const diasporaOnly = options.forceDiaspora === true || diasporaParam === "1" || diasporaParam === "true";

  const pageRaw = Number.parseInt(firstParam(raw.page) ?? "1", 10);
  const page = Number.isFinite(pageRaw) ? Math.min(500, Math.max(1, pageRaw)) : 1;

  return { q, category, type, minPrice, maxPrice, sort, diasporaOnly, page };
}

export function toCatalogFilters(
  params: ParsedCatalogParams,
  pageSize = CATALOG_PAGE_SIZE,
): CatalogFilters {
  return {
    q: params.q,
    category: params.category,
    type: params.type,
    minPrice: params.minPrice,
    maxPrice: params.maxPrice,
    sort: params.sort,
    diasporaOnly: params.diasporaOnly,
    page: params.page,
    pageSize,
  };
}

export interface CatalogQueryInput {
  q?: string;
  category?: string;
  type?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: string;
  diasporaOnly?: boolean;
  page?: number;
}

/** Build `?q=…` preserving only meaningful values (page 1 and default sort omitted). */
export function buildCatalogQuery(input: CatalogQueryInput): string {
  const search = new URLSearchParams();
  if (input.q) search.set("q", input.q);
  if (input.category) search.set("category", input.category);
  if (input.type) search.set("type", input.type);
  if (input.minPrice) search.set("minPrice", input.minPrice);
  if (input.maxPrice) search.set("maxPrice", input.maxPrice);
  if (input.sort && input.sort !== DEFAULT_CATALOG_SORT) search.set("sort", input.sort);
  if (input.diasporaOnly) search.set("diaspora", "1");
  if (input.page && input.page > 1) search.set("page", String(input.page));
  const query = search.toString();
  return query ? `?${query}` : "";
}

/** Pagination href for a listing page, keeping every active filter. */
export function catalogPageHref(
  basePath: string,
  params: ParsedCatalogParams,
  page: number,
  options: { omitCategory?: boolean; omitDiaspora?: boolean } = {},
): string {
  const query = buildCatalogQuery({
    q: params.q,
    category: options.omitCategory ? undefined : params.category,
    type: params.type,
    minPrice: params.minPrice,
    maxPrice: params.maxPrice,
    sort: params.sort,
    diasporaOnly: options.omitDiaspora ? false : params.diasporaOnly,
    page,
  });
  return `${basePath}${query}`;
}
