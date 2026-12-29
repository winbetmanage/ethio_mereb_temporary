import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getMarketplaceRules } from "@/server/services/settings.service";
import { notFound } from "next/navigation";
import {
  IconBuildingStore,
  IconCalendarClock,
  IconChevronRight,
  IconCircleCheck,
  IconClock,
  IconFileText,
  IconHourglass,
  IconListCheck,
  IconMapPin,
  IconMessageStar,
  IconRefresh,
  IconRosetteDiscountCheck,
  IconShieldCheck,
  IconStack2,
  IconStar,
  IconUsers,
  IconWorldPin,
} from "@tabler/icons-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Stars } from "@/components/ui/Stars";
import { AddToCartButton } from "@/components/storefront/AddToCartButton";
import { CategoryIcon } from "@/components/storefront/CategoryIcon";
import { BookRow, samplesToFill } from "@/components/landing/Books";
import { ProductComments } from "@/components/storefront/ProductComments";
import { ProductGallery } from "@/components/storefront/ProductGallery";
import { ReportProductButton } from "@/components/storefront/ReportProductButton";
import { WishlistButton } from "@/components/storefront/WishlistButton";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import {
  formatDate,
  formatFileSize,
  PRODUCT_TYPE_META,
} from "@/lib/utils/badges";
import { formatETB } from "@/lib/utils/money";
import { getProductBySlug, getProductComments, getRelatedProducts } from "@/server/queries/catalog.queries";

export const dynamic = "force-dynamic";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ comments?: string | string[] }>;
}

const COMMENTS_PER_PAGE = 20;

/** The page and its title both need the product: read it once. */
const loadProduct = cache(getProductBySlug);

export async function generateMetadata({ params }: Pick<ProductPageProps, "params">): Promise<Metadata> {
  const { slug } = await params;
  const product = await loadProduct(slug);
  if (!product) return { title: "Product not found" };
  return {
    title: product.title,
    description:
      product.shortDescription ??
      `${product.title} — ${product.categoryName} on Ethiomereb. Protected by escrow.`,
    openGraph: product.imageUrl ? { images: [{ url: product.imageUrl }] } : undefined,
  };
}

export default async function ProductPage({ params, searchParams }: ProductPageProps) {
  const { slug } = await params;
  const requestedComments = Math.trunc(Number((await searchParams).comments));
  const commentLimit = Math.min(Math.max(requestedComments || 0, COMMENTS_PER_PAGE), 1000);
  const product = await loadProduct(slug);
  if (!product) notFound();

  const session = await getSession();
  const isBuyer = session?.role === "BUYER";

  const [rules, related, wishlistRow, commentData] = await Promise.all([
    getMarketplaceRules(),
    getRelatedProducts({ id: product.id, categorySlug: product.categorySlug, type: product.type }, 8),
    isBuyer
      ? prisma.wishlistItem.findUnique({
          where: { userId_productId: { userId: session.id, productId: product.id } },
          select: { id: true },
        })
      : Promise.resolve(null),
    getProductComments(product.id, session, commentLimit),
  ]);

  const isBook = product.type === "DIGITAL_DOWNLOAD";
  const samples = isBook ? samplesToFill(related.length) : [];

  const typeMeta = PRODUCT_TYPE_META[product.type];
  const requiresScope = product.type !== "DIGITAL_DOWNLOAD";
  const hasDiscount =
    product.compareAtPrice !== null && Number(product.compareAtPrice) > Number(product.price);
  const discountPercent = hasDiscount
    ? Math.round((1 - Number(product.price) / Number(product.compareAtPrice)) * 100)
    : 0;
  const isPreorder = product.type === "PREORDER";
  const preorderUpcoming =
    isPreorder &&
    product.preorderReleaseDate !== null &&
    new Date(product.preorderReleaseDate).getTime() > Date.now();

  return (
    <div className="em-page py-6 sm:py-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
        <Link href="/" className="hover:text-brand-dark">
          Home
        </Link>
        <IconChevronRight className="size-3.5" aria-hidden="true" />
        <Link href="/catalog" className="hover:text-brand-dark">
          Catalog
        </Link>
        <IconChevronRight className="size-3.5" aria-hidden="true" />
        <Link href={`/category/${product.categorySlug}`} className="hover:text-brand-dark">
          {product.categoryName}
        </Link>
        <IconChevronRight className="size-3.5" aria-hidden="true" />
        <span className="line-clamp-1 font-medium text-ink">{product.title}</span>
      </nav>

      <div className="mt-4 grid gap-8 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10">
        {/* ---------------------------------------------------------------- */}
        {/* Left: gallery                                                     */}
        {/* ---------------------------------------------------------------- */}
        {/* On phones the buy box (title, subtitle, price) comes right after the cover. */}
        <div className="contents lg:block lg:space-y-6">
          <div className="min-w-0">
            <ProductGallery images={product.images} title={product.title} />
          </div>

          {/* Description + scope (desktop shows under gallery) */}
          <section className="em-card order-2 min-w-0 p-5 sm:p-6">
            <h2 className="text-base font-bold text-ink">About this {typeMeta.shortLabel.toLowerCase()}</h2>
            <div className="mt-3 space-y-3 text-sm leading-7 text-ink-muted">
              {product.description.split(/\n{2,}/).map((paragraph, index) => (
                <p key={index} className="whitespace-pre-line">
                  {paragraph}
                </p>
              ))}
            </div>
          </section>

          {requiresScope ? (
            <section className="em-card order-2 min-w-0 overflow-hidden">
              <div className="flex items-center gap-2 border-b border-line bg-surface-muted/50 px-5 py-3.5">
                <IconListCheck className="size-4 text-brand" aria-hidden="true" />
                <h2 className="text-sm font-bold text-ink">Fixed scope &amp; delivery</h2>
                <Badge tone="brand" className="ml-auto">
                  No scope creep
                </Badge>
              </div>

              <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
                {product.deliveryDays !== null ? (
                  <div className="bg-white px-4 py-3.5">
                    <dt className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                      <IconHourglass className="size-3.5" aria-hidden="true" />
                      Delivery
                    </dt>
                    <dd className="mt-1 text-sm font-bold text-ink">
                      {product.deliveryDays} day{product.deliveryDays === 1 ? "" : "s"}
                    </dd>
                  </div>
                ) : null}
                {product.revisionsIncluded !== null ? (
                  <div className="bg-white px-4 py-3.5">
                    <dt className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                      <IconRefresh className="size-3.5" aria-hidden="true" />
                      Revisions
                    </dt>
                    <dd className="mt-1 text-sm font-bold text-ink">
                      {product.revisionsIncluded === 0 ? "None included" : product.revisionsIncluded}
                    </dd>
                  </div>
                ) : null}
                {product.websitePages !== null ? (
                  <div className="bg-white px-4 py-3.5">
                    <dt className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                      <IconStack2 className="size-3.5" aria-hidden="true" />
                      Pages
                    </dt>
                    <dd className="mt-1 text-sm font-bold text-ink">
                      {product.websitePages} page{product.websitePages === 1 ? "" : "s"}
                    </dd>
                  </div>
                ) : null}
                {product.supportPeriodDays !== null ? (
                  <div className="bg-white px-4 py-3.5">
                    <dt className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                      <IconClock className="size-3.5" aria-hidden="true" />
                      Support
                    </dt>
                    <dd className="mt-1 text-sm font-bold text-ink">
                      {product.supportPeriodDays} day{product.supportPeriodDays === 1 ? "" : "s"}
                    </dd>
                  </div>
                ) : null}
                {product.preorderReleaseDate ? (
                  <div className="bg-white px-4 py-3.5">
                    <dt className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                      <IconCalendarClock className="size-3.5" aria-hidden="true" />
                      Release date
                    </dt>
                    <dd className="mt-1 text-sm font-bold text-ink">
                      {formatDate(product.preorderReleaseDate)}
                    </dd>
                  </div>
                ) : null}
              </dl>

              <div className="space-y-5 p-5 sm:p-6">
                {product.scopeSummary ? (
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
                      Scope summary
                    </h3>
                    <p className="mt-1.5 whitespace-pre-line text-sm leading-6 text-ink">
                      {product.scopeSummary}
                    </p>
                  </div>
                ) : null}

                <div className="grid gap-5 sm:grid-cols-2">
                  {product.deliverables.length > 0 ? (
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
                        What you&apos;ll receive
                      </h3>
                      <ul className="mt-2 space-y-1.5">
                        {product.deliverables.map((item, index) => (
                          <li key={`${item}-${index}`} className="flex items-start gap-2 text-sm text-ink">
                            <IconCircleCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {product.websiteFeatures.length > 0 ? (
                    <div>
                      <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-faint">
                        <IconWorldPin className="size-3.5" aria-hidden="true" />
                        Website features
                      </h3>
                      <ul className="mt-2 space-y-1.5">
                        {product.websiteFeatures.map((item, index) => (
                          <li key={`${item}-${index}`} className="flex items-start gap-2 text-sm text-ink">
                            <IconCircleCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>

                {product.buyerRequirements ? (
                  <div className="rounded-xl border border-accent/30 bg-accent-soft/70 px-4 py-3.5">
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-accent-dark">
                      <IconUsers className="size-3.5" aria-hidden="true" />
                      What the seller needs from you
                    </h3>
                    <p className="mt-1.5 whitespace-pre-line text-sm leading-6 text-ink">
                      {product.buyerRequirements}
                    </p>
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}

          {product.files.length > 0 ? (
            <section className="em-card order-2 min-w-0 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                  <IconFileText className="size-4 text-brand" aria-hidden="true" />
                  {product.type === "DIGITAL_DOWNLOAD" ? "What's in the download" : "Included files"}
                </h2>
                <Badge tone="neutral">
                  {product.files.length} file{product.files.length === 1 ? "" : "s"}
                </Badge>
              </div>
              <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
                {product.files.map((file) => (
                  <li key={file.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <IconFileText className="size-4 shrink-0 text-ink-faint" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-ink">{file.title}</span>
                        <span className="block truncate text-xs text-ink-faint">{file.fileName}</span>
                      </span>
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-ink-muted">
                      {formatFileSize(file.sizeBytes)}
                      {file.version > 1 ? ` · v${file.version}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex items-start gap-1.5 text-xs leading-5 text-ink-muted">
                <IconShieldCheck className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
                Files are stored privately. Download links unlock on your order page as soon as an admin
                confirms your payment and funds enter escrow.
              </p>
            </section>
          ) : null}
        </div>

        {/* ---------------------------------------------------------------- */}
        {/* Right: buy box                                                    */}
        {/* ---------------------------------------------------------------- */}
        <div className="order-1 min-w-0 space-y-5 lg:sticky lg:top-24 lg:self-start">
          <section className="em-card overflow-hidden">
            <div className="space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={typeMeta.tone}>
                  {typeMeta.instantDelivery ? (
                    <IconClock className="size-3" aria-hidden="true" />
                  ) : (
                    <IconCalendarClock className="size-3" aria-hidden="true" />
                  )}
                  {typeMeta.label}
                </Badge>
                <Link href={`/category/${product.categorySlug}`}>
                  <Badge tone="neutral" className="transition hover:border-brand/30 hover:text-brand-dark">
                    <CategoryIcon name={null} className="size-3" />
                    {product.categoryName}
                  </Badge>
                </Link>
                {product.isFeatured ? <Badge tone="gold">Featured</Badge> : null}
              </div>

              <div>
                <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-ink sm:text-[1.75rem]">
                  {product.title}
                </h1>
                {product.shortDescription ? (
                  <p className="mt-2 text-sm leading-6 text-ink-muted">{product.shortDescription}</p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
                {product.ratingCount > 0 ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Stars value={product.ratingAvg} showValue size="sm" />
                    <span className="text-xs text-ink-muted">({product.ratingCount} reviews)</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                    <IconStar className="size-4 text-line" aria-hidden="true" />
                    No reviews yet
                  </span>
                )}
                <span className="text-xs text-ink-faint">·</span>
                <span className="text-xs text-ink-muted">
                  {product.salesCount} sale{product.salesCount === 1 ? "" : "s"}
                </span>
              </div>

              {/* Price */}
              <div className="rounded-2xl border border-line bg-surface-muted/50 px-4 py-4">
                <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
                  <span className="text-3xl font-extrabold tabular-nums tracking-tight text-ink">
                    {formatETB(product.price)}
                  </span>
                  {hasDiscount && product.compareAtPrice ? (
                    <>
                      <span className="pb-1 text-sm text-ink-faint line-through">
                        {formatETB(product.compareAtPrice)}
                      </span>
                      <Badge tone="danger" className="mb-1">
                        Save {discountPercent}%
                      </Badge>
                    </>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  One-time payment · buyer pays the listed price, no extra platform fee
                </p>
              </div>

              {/* Preorder notice */}
              {isPreorder && product.preorderReleaseDate ? (
                <div className="rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-3 text-xs leading-5 text-accent-dark">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <IconCalendarClock className="size-4" aria-hidden="true" />
                    {preorderUpcoming ? "Upcoming preorder" : "Release date passed"}
                  </p>
                  <p className="mt-1">
                    {preorderUpcoming
                      ? `Reserve now and the seller delivers on or before ${formatDate(product.preorderReleaseDate)}. Funds stay in escrow until you confirm delivery.`
                      : `Scheduled for release on ${formatDate(product.preorderReleaseDate)}. The seller delivers through your order page and escrow releases only after you confirm.`}
                  </p>
                </div>
              ) : null}

              {/* Actions */}
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <div className="flex-1">
                  <AddToCartButton
                    productId={product.id}
                    productType={product.type}
                    redirectTo={`/product/${product.slug}`}
                    size="lg"
                    fullWidth
                    variant="outline"
                    buyNow
                  />
                </div>
                {!session || isBuyer ? (
                  <WishlistButton
                    productId={product.id}
                    initialSaved={Boolean(wishlistRow)}
                    redirectTo={`/product/${product.slug}`}
                    variant="icon"
                    className="[&>button]:size-12"
                  />
                ) : null}
              </div>

              {!session ? (
                <p className="text-center text-xs text-ink-muted">
                  You&apos;ll be asked to log in or create a free account before you pay.
                </p>
              ) : null}

              {/* Trust list */}
              <ul className="grid gap-2 rounded-2xl border border-brand/20 bg-brand-light/40 p-4 text-xs leading-5 text-brand-dark">
                <li className="flex items-start gap-2">
                  <IconShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold">Escrow protected.</strong> Your payment is held by
                    Ethiomereb until you confirm delivery.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <IconRosetteDiscountCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold">Verified manual payments.</strong> Pay via{" "}
                    {rules.payment.text}.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <IconClock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold">
                      {rules.escrow.holdText}
                    </strong>{" "}
                    after delivery to tell us if something is wrong.
                  </span>
                </li>
              </ul>
            </div>

            {/* Seller strip */}
            <div className="border-t border-line bg-surface-muted/40 px-5 py-4 sm:px-6">
              <div className="flex items-center justify-between gap-3">
                <Link
                  href={`/seller/${product.seller.id}`}
                  className="focus-ring group flex min-w-0 items-center gap-3 rounded-xl"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brand-dark text-sm font-bold text-white">
                    {product.seller.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.seller.logoUrl}
                        alt={product.seller.storeName}
                        className="size-full object-cover"
                      />
                    ) : (
                      product.seller.storeName.charAt(0).toUpperCase()
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-sm font-bold text-ink group-hover:text-brand-dark">
                      <span className="truncate">{product.seller.storeName}</span>
                      {product.seller.kycVerified ? (
                        <IconRosetteDiscountCheck className="size-4 shrink-0 text-brand" aria-label="KYC verified seller" />
                      ) : null}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted">
                      <span className="inline-flex items-center gap-1">
                        <IconMapPin className="size-3" aria-hidden="true" />
                        {[product.seller.city, product.seller.region].filter(Boolean).join(", ") || "Ethiopia"}
                      </span>
                      {product.seller.ratingCount > 0 ? (
                        <span className="inline-flex items-center gap-1">
                          <IconStar className="size-3 fill-accent text-accent" aria-hidden="true" />
                          {product.seller.ratingAvg.toFixed(1)} ({product.seller.ratingCount})
                        </span>
                      ) : null}
                      <span>
                        {product.seller.completedSalesCount} completed sale
                        {product.seller.completedSalesCount === 1 ? "" : "s"}
                      </span>
                    </span>
                  </span>
                </Link>
                <Button href={`/seller/${product.seller.id}`} variant="outline" size="sm">
                  <IconBuildingStore className="size-3.5" aria-hidden="true" />
                  Store
                </Button>
              </div>
            </div>
          </section>

          {/* Payment methods */}
          {rules.payment.providers.length > 0 ? (
          <div className="em-card-muted px-4 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
              Accepted payment methods
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {rules.payment.providers.map((provider) => (
                <Badge key={provider} tone="neutral" className="bg-white">
                  {provider}
                </Badge>
              ))}
            </div>
          </div>
          ) : null}
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Reviews                                                             */}
      {/* ------------------------------------------------------------------ */}
      <section id="reviews" className="mt-12 scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="em-eyebrow">Verified buyers only</p>
            <h2 className="em-section-title mt-1">Reviews</h2>
          </div>
          {product.ratingCount > 0 ? (
            <div className="flex items-center gap-2 rounded-2xl border border-line bg-white px-4 py-2.5 shadow-card">
              <span className="text-2xl font-extrabold tabular-nums text-ink">
                {product.ratingAvg.toFixed(1)}
              </span>
              <div>
                <Stars value={product.ratingAvg} size="sm" />
                <p className="text-[11px] text-ink-muted">
                  {product.ratingCount} review{product.ratingCount === 1 ? "" : "s"}
                </p>
              </div>
            </div>
          ) : null}
        </div>

        {product.reviews.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-line bg-white px-5 py-8 text-center">
            <IconMessageStar className="mx-auto size-7 text-ink-faint" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-ink">No reviews yet</p>
            <p className="mt-1 text-xs text-ink-muted">
              Reviews can only be left by buyers with a completed order.
            </p>
          </div>
        ) : (
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {product.reviews.map((review) => (
              <li key={review.id} className="em-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="flex size-8 items-center justify-center rounded-full bg-brand-light text-xs font-bold text-brand-dark">
                        {review.buyerName.charAt(0).toUpperCase()}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-ink">{review.buyerName}</p>
                        <p className="text-[11px] text-ink-faint">{formatDate(review.createdAt)}</p>
                      </div>
                    </div>
                  </div>
                  <Stars value={review.rating} size="sm" />
                </div>
                {review.title ? <p className="mt-3 text-sm font-bold text-ink">{review.title}</p> : null}
                {review.comment ? (
                  <p className="mt-1 whitespace-pre-line text-sm leading-6 text-ink-muted">{review.comment}</p>
                ) : null}
                {review.sellerReply ? (
                  <div className="mt-3 rounded-xl bg-surface-muted px-3.5 py-2.5 text-xs leading-5 text-ink-muted">
                    <span className="font-semibold text-ink">Seller reply:</span> {review.sellerReply}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <ProductComments
        productId={product.id}
        path={`/product/${product.slug}`}
        signedIn={Boolean(session)}
        total={commentData.total}
        comments={commentData.comments}
        pageSize={COMMENTS_PER_PAGE}
      />

      {/* Report */}
      <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        <p className="text-xs text-ink-muted">
          Something wrong with this listing? Let our moderators know.
        </p>
        <ReportProductButton
          productId={product.id}
          productTitle={product.title}
          redirectTo={`/product/${product.slug}`}
        />
      </div>

      {/* Other books */}
      {related.length + samples.length > 0 ? (
        <section aria-labelledby="other-title" className="mt-12">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <h2 id="other-title" className="em-section-title">
              {isBook ? "Other books" : "You might also like"}
            </h2>
            <Link
              href="/catalog"
              className="focus-ring inline-flex min-h-11 items-center gap-1 rounded-lg text-sm font-semibold text-brand-dark hover:underline"
            >
              See all products
              <IconChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <BookRow label={isBook ? "Other books" : "Other products"} products={related} samples={samples} />
        </section>
      ) : null}
    </div>
  );
}
