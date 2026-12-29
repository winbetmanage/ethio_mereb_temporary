/**
 * Public storefront read queries (Server Components only).
 * Only APPROVED products from APPROVED sellers are ever exposed here.
 */
import { Prisma } from "@prisma/client";
import { PRIMARY_CATEGORIES } from "@/config/categories";
import { prisma } from "@/lib/db/prisma";
import { toMoneyString } from "@/lib/utils/money";
import type {
  CategorySummary,
  Paginated,
  ProductCardData,
  ProductCommentItem,
  ProductDetailData,
  ProductReviewItem,
  ProductType,
  SellerPublicProfileData,
} from "@/types";
import type { CatalogFilters } from "@/types";

// ---------------------------------------------------------------------------
// Shared select / mappers
// ---------------------------------------------------------------------------

export const productCardSelect = {
  id: true,
  slug: true,
  title: true,
  shortDescription: true,
  price: true,
  compareAtPrice: true,
  type: true,
  isFeatured: true,
  ratingAvg: true,
  ratingCount: true,
  salesCount: true,
  deliveryDays: true,
  preorderReleaseDate: true,
  createdAt: true,
  category: { select: { name: true, slug: true } },
  seller: { select: { id: true, storeName: true, kycStatus: true } },
  images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
} satisfies Prisma.ProductSelect;

type ProductCardRow = Prisma.ProductGetPayload<{ select: typeof productCardSelect }>;

export function toProductCard(row: ProductCardRow): ProductCardData {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    shortDescription: row.shortDescription,
    price: toMoneyString(row.price),
    compareAtPrice: row.compareAtPrice ? toMoneyString(row.compareAtPrice) : null,
    type: row.type,
    categoryName: row.category.name,
    categorySlug: row.category.slug,
    sellerId: row.seller.id,
    sellerName: row.seller.storeName,
    sellerVerified: row.seller.kycStatus === "VERIFIED",
    imageUrl: row.images[0]?.url ?? null,
    ratingAvg: Number(row.ratingAvg),
    ratingCount: row.ratingCount,
    salesCount: row.salesCount,
    isFeatured: row.isFeatured,
    deliveryDays: row.deliveryDays,
    preorderReleaseDate: row.preorderReleaseDate ? row.preorderReleaseDate.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Json column → string[] (safe for null / malformed values). */
export function jsonToStringArray(value: Prisma.JsonValue | null | undefined): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === "string");
}

/** Filter clause shared by every public product query. */
export const PUBLIC_PRODUCT_WHERE = {
  status: "APPROVED",
  seller: { status: "APPROVED" },
} satisfies Prisma.ProductWhereInput;

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export async function listCategories(): Promise<CategorySummary[]> {
  const categories = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    include: {
      _count: {
        select: {
          products: { where: { status: "APPROVED", seller: { status: "APPROVED" } } },
        },
      },
    },
  });

  return categories.map((category) => ({
    id: category.id,
    slug: category.slug,
    name: category.name,
    description: category.description,
    icon: category.icon,
    productCount: category._count.products,
  }));
}

export async function getCategoryBySlug(slug: string): Promise<CategorySummary | null> {
  const category = await prisma.category.findFirst({
    where: { slug, isActive: true },
    include: {
      _count: {
        select: {
          products: { where: { status: "APPROVED", seller: { status: "APPROVED" } } },
        },
      },
    },
  });
  if (!category) return null;

  return {
    id: category.id,
    slug: category.slug,
    name: category.name,
    description: category.description,
    icon: category.icon,
    productCount: category._count.products,
  };
}

// ---------------------------------------------------------------------------
// Catalog listing / search
// ---------------------------------------------------------------------------

const SORT_OPTIONS: Record<
  NonNullable<CatalogFilters["sort"]>,
  Prisma.ProductOrderByWithRelationInput[]
> = {
  newest: [{ publishedAt: "desc" }, { createdAt: "desc" }],
  popular: [{ salesCount: "desc" }, { ratingAvg: "desc" }, { createdAt: "desc" }],
  price_asc: [{ price: "asc" }, { createdAt: "desc" }],
  price_desc: [{ price: "desc" }, { createdAt: "desc" }],
  rating: [{ ratingAvg: "desc" }, { ratingCount: "desc" }, { salesCount: "desc" }],
};

export async function listProducts(filters: CatalogFilters): Promise<Paginated<ProductCardData>> {
  const page = Math.max(1, Math.trunc(filters.page ?? 1));
  const pageSize = Math.min(48, Math.max(1, Math.trunc(filters.pageSize ?? 12)));
  const q = filters.q?.trim();

  // Resolve category scope: single category, diaspora-friendly categories, or both.
  const diasporaSlugs = PRIMARY_CATEGORIES.filter((category) => category.diasporaFriendly).map(
    (category) => category.slug as string,
  );
  let categorySlugs: string[] | null = null;
  if (filters.category) {
    categorySlugs = filters.diasporaOnly
      ? diasporaSlugs.includes(filters.category)
        ? [filters.category]
        : []
      : [filters.category];
  } else if (filters.diasporaOnly) {
    categorySlugs = diasporaSlugs;
  }

  const where: Prisma.ProductWhereInput = {
    ...PUBLIC_PRODUCT_WHERE,
    ...(categorySlugs ? { category: { slug: { in: categorySlugs }, isActive: true } } : {}),
    ...(filters.type ? { type: filters.type } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q } },
            { shortDescription: { contains: q } },
            { description: { contains: q } },
            { category: { name: { contains: q } } },
            { seller: { storeName: { contains: q } } },
          ],
        }
      : {}),
  };

  // Price range filters (display-only bounds — Prisma Decimal accepts decimal strings).
  if (filters.minPrice || filters.maxPrice) {
    where.price = {
      ...(filters.minPrice ? { gte: new Prisma.Decimal(filters.minPrice) } : {}),
      ...(filters.maxPrice ? { lte: new Prisma.Decimal(filters.maxPrice) } : {}),
    };
  }

  const orderBy = SORT_OPTIONS[filters.sort ?? "newest"] ?? SORT_OPTIONS.newest;

  const [rows, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: productCardSelect,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    items: rows.map(toProductCard),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// ---------------------------------------------------------------------------
// Discovery rows for the home page
// ---------------------------------------------------------------------------

export async function listFeaturedProducts(limit = 8): Promise<ProductCardData[]> {
  const rows = await prisma.product.findMany({
    where: { ...PUBLIC_PRODUCT_WHERE, isFeatured: true },
    orderBy: [{ salesCount: "desc" }, { createdAt: "desc" }],
    take: limit,
    select: productCardSelect,
  });
  return rows.map(toProductCard);
}

export async function listNewArrivals(limit = 8): Promise<ProductCardData[]> {
  const rows = await prisma.product.findMany({
    where: PUBLIC_PRODUCT_WHERE,
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: limit,
    select: productCardSelect,
  });
  return rows.map(toProductCard);
}

export async function listTopRatedProducts(limit = 8): Promise<ProductCardData[]> {
  const rows = await prisma.product.findMany({
    where: { ...PUBLIC_PRODUCT_WHERE, ratingCount: { gte: 1 } },
    orderBy: [{ ratingAvg: "desc" }, { ratingCount: "desc" }, { salesCount: "desc" }],
    take: limit,
    select: productCardSelect,
  });
  return rows.map(toProductCard);
}

export async function listProductsByType(type: ProductType, limit = 8): Promise<ProductCardData[]> {
  const rows = await prisma.product.findMany({
    where: { ...PUBLIC_PRODUCT_WHERE, type },
    orderBy: [{ salesCount: "desc" }, { createdAt: "desc" }],
    take: limit,
    select: productCardSelect,
  });
  return rows.map(toProductCard);
}

/** Products the seller published most recently (used by the Diaspora picks page). */
export async function listProductsBySellerIds(sellerIds: string[], limit = 12): Promise<ProductCardData[]> {
  if (sellerIds.length === 0) return [];
  const rows = await prisma.product.findMany({
    where: { ...PUBLIC_PRODUCT_WHERE, sellerId: { in: sellerIds } },
    orderBy: [{ salesCount: "desc" }, { createdAt: "desc" }],
    take: limit,
    select: productCardSelect,
  });
  return rows.map(toProductCard);
}

// ---------------------------------------------------------------------------
// Product detail
// ---------------------------------------------------------------------------

export async function getProductBySlug(slug: string): Promise<ProductDetailData | null> {
  const product = await prisma.product.findFirst({
    where: { ...PUBLIC_PRODUCT_WHERE, slug },
    include: {
      category: { select: { name: true, slug: true } },
      seller: {
        select: {
          id: true,
          storeName: true,
          slug: true,
          tagline: true,
          bio: true,
          logoUrl: true,
          region: true,
          city: true,
          ratingAvg: true,
          ratingCount: true,
          completedSalesCount: true,
          approvedAt: true,
          kycStatus: true,
        },
      },
      images: { orderBy: { sortOrder: "asc" } },
      files: {
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
        include: { file: { select: { fileName: true, sizeBytes: true } } },
      },
      reviews: {
        where: { isPublished: true },
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { buyer: { select: { name: true } } },
      },
    },
  });

  if (!product) return null;

  const reviews: ProductReviewItem[] = product.reviews.map((review) => ({
    id: review.id,
    rating: review.rating,
    title: review.title,
    comment: review.comment,
    buyerName: maskBuyerName(review.buyer.name),
    createdAt: review.createdAt.toISOString(),
    sellerReply: review.sellerReply,
  }));

  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    shortDescription: product.shortDescription,
    description: product.description,
    price: toMoneyString(product.price),
    compareAtPrice: product.compareAtPrice ? toMoneyString(product.compareAtPrice) : null,
    type: product.type,
    categoryName: product.category.name,
    categorySlug: product.category.slug,
    sellerId: product.seller.id,
    sellerName: product.seller.storeName,
    sellerVerified: product.seller.kycStatus === "VERIFIED",
    seller: {
      id: product.seller.id,
      storeName: product.seller.storeName,
      slug: product.seller.slug,
      tagline: product.seller.tagline,
      bio: product.seller.bio,
      logoUrl: product.seller.logoUrl,
      region: product.seller.region,
      city: product.seller.city,
      ratingAvg: Number(product.seller.ratingAvg),
      ratingCount: product.seller.ratingCount,
      completedSalesCount: product.seller.completedSalesCount,
      approvedAt: product.seller.approvedAt ? product.seller.approvedAt.toISOString() : null,
      kycVerified: product.seller.kycStatus === "VERIFIED",
    },
    imageUrl: product.images[0]?.url ?? null,
    images: product.images.map((image) => ({ id: image.id, url: image.url, alt: image.alt })),
    ratingAvg: Number(product.ratingAvg),
    ratingCount: product.ratingCount,
    salesCount: product.salesCount,
    isFeatured: product.isFeatured,
    deliveryDays: product.deliveryDays,
    preorderReleaseDate: product.preorderReleaseDate ? product.preorderReleaseDate.toISOString() : null,
    createdAt: product.createdAt.toISOString(),
    revisionsIncluded: product.revisionsIncluded,
    scopeSummary: product.scopeSummary,
    deliverables: jsonToStringArray(product.deliverables),
    buyerRequirements: product.buyerRequirements,
    supportPeriodDays: product.supportPeriodDays,
    websitePages: product.websitePages,
    websiteFeatures: jsonToStringArray(product.websiteFeatures),
    files: product.files.map((file) => ({
      id: file.id,
      title: file.title,
      fileName: file.file.fileName,
      sizeBytes: file.file.sizeBytes,
      version: file.version,
      isPrimary: file.isPrimary,
    })),
    reviews,
  };
}

/** Newest comments first. `viewer` decides which ones show a delete button. */
export async function getProductComments(
  productId: string,
  viewer: { id: string; role: string } | null,
  limit: number,
): Promise<{ total: number; comments: ProductCommentItem[] }> {
  const [total, rows] = await Promise.all([
    prisma.productComment.count({ where: { productId } }),
    prisma.productComment.findMany({
      where: { productId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
      include: {
        product: { select: { sellerId: true } },
        user: {
          select: { name: true, role: true, sellerProfile: { select: { id: true, storeName: true } } },
        },
      },
    }),
  ]);

  return {
    total,
    comments: rows.map((row) => {
      const store = row.user.role === "SELLER" ? row.user.sellerProfile : null;
      const isMine = viewer?.id === row.userId;
      return {
        id: row.id,
        body: row.body,
        authorName:
          row.user.role === "ADMIN" ? "Ethiomereb" : (store?.storeName ?? maskBuyerName(row.user.name)),
        authorBadge:
          row.user.role === "ADMIN" ? "Admin" : store && store.id === row.product.sellerId ? "Seller" : null,
        isMine,
        canDelete: isMine || viewer?.role === "ADMIN",
        createdAt: row.createdAt.toISOString(),
      };
    }),
  };
}

/** Other products to look at next: the same kind only, those in the same category first, then the newest. */
export async function getRelatedProducts(
  product: { id: string; categorySlug: string; type: ProductType },
  limit = 8,
): Promise<ProductCardData[]> {
  const others = { ...PUBLIC_PRODUCT_WHERE, type: product.type, id: { not: product.id } };
  const [sameCategory, newest] = await Promise.all([
    prisma.product.findMany({
      where: { ...others, category: { slug: product.categorySlug } },
      orderBy: [{ salesCount: "desc" }, { createdAt: "desc" }],
      take: limit,
      select: productCardSelect,
    }),
    prisma.product.findMany({
      where: others,
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: limit,
      select: productCardSelect,
    }),
  ]);
  const seen = new Set(sameCategory.map((row) => row.id));
  return [...sameCategory, ...newest.filter((row) => !seen.has(row.id))].slice(0, limit).map(toProductCard);
}

// ---------------------------------------------------------------------------
// Public seller profile
// ---------------------------------------------------------------------------

export async function getPublicSellerProfile(sellerId: string): Promise<SellerPublicProfileData | null> {
  const seller = await prisma.sellerProfile.findFirst({
    where: { id: sellerId, status: "APPROVED" },
    select: {
      id: true,
      storeName: true,
      slug: true,
      tagline: true,
      bio: true,
      logoUrl: true,
      region: true,
      city: true,
      approvedAt: true,
      ratingAvg: true,
      ratingCount: true,
      completedSalesCount: true,
      kycStatus: true,
      products: {
        where: { status: "APPROVED" },
        orderBy: [{ salesCount: "desc" }, { createdAt: "desc" }],
        select: productCardSelect,
      },
    },
  });
  if (!seller) return null;

  return {
    id: seller.id,
    storeName: seller.storeName,
    slug: seller.slug,
    tagline: seller.tagline,
    bio: seller.bio,
    logoUrl: seller.logoUrl,
    region: seller.region,
    city: seller.city,
    approvedAt: seller.approvedAt ? seller.approvedAt.toISOString() : null,
    ratingAvg: Number(seller.ratingAvg),
    ratingCount: seller.ratingCount,
    completedSalesCount: seller.completedSalesCount,
    kycVerified: seller.kycStatus === "VERIFIED",
    products: seller.products.map(toProductCard),
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** "Abebe Kebede" → "Abebe K." for public review display. */
export function maskBuyerName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Verified buyer";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

/** Small trust numbers for the home-page hero. */
export async function getStorefrontStats(): Promise<{
  liveProducts: number;
  approvedSellers: number;
  categories: number;
}> {
  const [liveProducts, approvedSellers, categories] = await prisma.$transaction([
    prisma.product.count({ where: PUBLIC_PRODUCT_WHERE }),
    prisma.sellerProfile.count({ where: { status: "APPROVED" } }),
    prisma.category.count({ where: { isActive: true } }),
  ]);
  return { liveProducts, approvedSellers, categories };
}
