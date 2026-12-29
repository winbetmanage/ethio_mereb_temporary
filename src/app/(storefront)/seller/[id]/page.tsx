import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  IconBuildingStore,
  IconCalendarMonth,
  IconChevronRight,
  IconMapPin,
  IconPackageOff,
  IconRosetteDiscountCheck,
  IconShieldCheck,
  IconStar,
} from "@tabler/icons-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/shared/EmptyState";
import { ProductCard } from "@/components/storefront/ProductCard";
import { formatDate, getSellerBadges } from "@/lib/utils/badges";
import { getPublicSellerProfile } from "@/server/queries/catalog.queries";

export const dynamic = "force-dynamic";

interface SellerPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: SellerPageProps): Promise<Metadata> {
  const { id } = await params;
  const seller = await getPublicSellerProfile(id);
  if (!seller) return { title: "Seller not found" };
  return {
    title: seller.storeName,
    description: seller.tagline ?? seller.bio ?? `Shop from ${seller.storeName} on Ethiomereb.`,
  };
}

export default async function SellerProfilePage({ params }: SellerPageProps) {
  const { id } = await params;
  const seller = await getPublicSellerProfile(id);
  if (!seller) notFound();

  const badges = getSellerBadges({
    approvedAt: seller.approvedAt,
    kycStatus: seller.kycVerified ? "VERIFIED" : null,
    ratingAvg: seller.ratingAvg,
    ratingCount: seller.ratingCount,
    completedSalesCount: seller.completedSalesCount,
  });

  const location = [seller.city, seller.region].filter(Boolean).join(", ");
  const initial = seller.storeName.charAt(0).toUpperCase();

  return (
    <div className="em-page py-6 sm:py-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
        <Link href="/" className="hover:text-brand-dark">
          Home
        </Link>
        <IconChevronRight className="size-3.5" aria-hidden="true" />
        <Link href="/catalog" className="hover:text-brand-dark">
          Catalog
        </Link>
        <IconChevronRight className="size-3.5" aria-hidden="true" />
        <span className="font-medium text-ink">{seller.storeName}</span>
      </nav>

      {/* Store header */}
      <section className="relative mt-4 overflow-hidden rounded-3xl border border-line bg-white shadow-card">
        <div className="h-24 bg-gradient-to-r from-brand-dark via-brand to-brand/70 sm:h-28" aria-hidden="true" />
        <div className="px-5 pb-6 sm:px-8">
          <div className="-mt-10 flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-end gap-4">
              <span className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-brand-dark text-2xl font-extrabold text-white shadow-card sm:size-24">
                {seller.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={seller.logoUrl}
                    alt={`${seller.storeName} logo`}
                    className="size-full object-cover"
                  />
                ) : (
                  initial
                )}
              </span>
              <div className="pb-1">
                <h1 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                  {seller.storeName}
                  {seller.kycVerified ? (
                    <IconRosetteDiscountCheck className="size-5 text-brand" aria-label="KYC verified seller" />
                  ) : null}
                </h1>
                {seller.tagline ? <p className="mt-0.5 text-sm text-ink-muted">{seller.tagline}</p> : null}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pb-1">
              {badges.map((badge) => (
                <Badge key={badge.key} tone={badge.tone}>
                  {badge.label}
                </Badge>
              ))}
            </div>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
            <div>
              {seller.bio ? (
                <p className="whitespace-pre-line text-sm leading-7 text-ink-muted">{seller.bio}</p>
              ) : (
                <p className="text-sm italic text-ink-faint">This seller hasn&apos;t added a bio yet.</p>
              )}
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-muted">
                {location ? (
                  <span className="inline-flex items-center gap-1.5">
                    <IconMapPin className="size-3.5 text-ink-faint" aria-hidden="true" />
                    {location}
                  </span>
                ) : null}
                {seller.approvedAt ? (
                  <span className="inline-flex items-center gap-1.5">
                    <IconCalendarMonth className="size-3.5 text-ink-faint" aria-hidden="true" />
                    Selling since {formatDate(seller.approvedAt)}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1.5">
                  <IconBuildingStore className="size-3.5 text-ink-faint" aria-hidden="true" />
                  {seller.products.length} live product{seller.products.length === 1 ? "" : "s"}
                </span>
              </div>
            </div>

            <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-2xl border border-line bg-line">
              <div className="bg-surface-muted/40 px-3 py-3.5 text-center">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Rating</dt>
                <dd className="mt-1 flex items-center justify-center gap-1 text-base font-extrabold text-ink">
                  {seller.ratingCount > 0 ? (
                    <>
                      {seller.ratingAvg.toFixed(1)}
                      <IconStar className="size-3.5 fill-accent text-accent" aria-hidden="true" />
                    </>
                  ) : (
                    "—"
                  )}
                </dd>
                <dd className="text-[11px] text-ink-faint">
                  {seller.ratingCount} review{seller.ratingCount === 1 ? "" : "s"}
                </dd>
              </div>
              <div className="bg-surface-muted/40 px-3 py-3.5 text-center">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Sales</dt>
                <dd className="mt-1 text-base font-extrabold tabular-nums text-ink">
                  {seller.completedSalesCount}
                </dd>
                <dd className="text-[11px] text-ink-faint">completed</dd>
              </div>
              <div className="bg-surface-muted/40 px-3 py-3.5 text-center">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Escrow</dt>
                <dd className="mt-1 flex items-center justify-center text-brand-dark">
                  <IconShieldCheck className="size-5" aria-label="Protected by escrow" />
                </dd>
                <dd className="text-[11px] text-ink-faint">protected</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* Products */}
      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="em-eyebrow">Storefront</p>
            <h2 className="em-section-title mt-1">Products from {seller.storeName}</h2>
          </div>
          <Button href="/catalog" variant="outline" size="sm">
            Browse all sellers
          </Button>
        </div>

        {seller.products.length === 0 ? (
          <EmptyState
            className="mt-5"
            icon={IconPackageOff}
            title="No live products yet"
            description={`${seller.storeName} is preparing their first listings. Check back soon.`}
            action={
              <Button href="/catalog" variant="outline">
                Browse the catalog
              </Button>
            }
          />
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {seller.products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
