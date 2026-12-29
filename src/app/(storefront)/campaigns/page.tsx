import type { Metadata } from "next";
import Link from "next/link";
import {
  IconArrowRight,
  IconBuildingStore,
  IconCalendarClock,
  IconFileText,
  IconFlag,
  IconRosetteDiscountCheck,
  IconShieldCheck,
  IconSparkles,
  IconSpeakerphone,
  IconStack2,
  IconWallet,
  IconWorldPin,
} from "@tabler/icons-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ProductRow } from "@/components/storefront/ProductRow";
import { getMarketplaceRules } from "@/server/services/settings.service";
import { formatETB, formatPercent } from "@/lib/utils/money";
import {
  listFeaturedProducts,
  listProducts,
  listProductsByType,
} from "@/server/queries/catalog.queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Campaigns",
  description:
    "Seasonal campaigns and featured collections on Ethiomereb — culture and faith, diaspora picks, website packs and more.",
};

export default async function CampaignsPage() {
  const RULES = await getMarketplaceRules();
  const [featured, culture, diaspora, websites, preorders] = await Promise.all([
    listFeaturedProducts(4),
    listProducts({ category: "culture-faith", sort: "popular", pageSize: 4 }),
    listProducts({ diasporaOnly: true, sort: "popular", pageSize: 4 }),
    listProductsByType("WEBSITE_PACK", 4),
    listProductsByType("PREORDER", 4),
  ]);

  const campaigns = [
    {
      title: "Culture & Faith",
      description:
        "Ethiopian history, language, heritage and faith resources from Ethiopian creators.",
      href: "/category/culture-faith",
      icon: IconSparkles,
      badge: "Culture",
      tone: "gold" as const,
    },
    {
      title: "Diaspora picks",
      description: "Digital products and remote services that can be delivered anywhere in the world.",
      href: "/diaspora",
      icon: IconFlag,
      badge: "Diaspora",
      tone: "brand" as const,
    },
    {
      title: "Website packs",
      description: "Fixed-scope websites built by vetted Ethiopian developers and studios.",
      href: "/catalog?type=WEBSITE_PACK",
      icon: IconWorldPin,
      badge: "Fixed scope",
      tone: "info" as const,
    },
    {
      title: "Preorders",
      description: "Reserve upcoming products before release — funds held in escrow until delivery.",
      href: "/catalog?type=PREORDER",
      icon: IconCalendarClock,
      badge: "Coming soon",
      tone: "accent" as const,
    },
  ];

  return (
    <div className="em-page py-10 sm:py-14">
      <section className="relative overflow-hidden rounded-3xl border border-line bg-white p-6 shadow-card sm:p-10">
        <div className="em-bg-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative max-w-2xl">
          <Badge tone="accent">
            <IconSpeakerphone className="size-3" aria-hidden="true" />
            Campaigns &amp; collections
          </Badge>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            Discover what Ethiopian creators are building right now
          </h1>
          <p className="mt-3 text-base leading-7 text-ink-muted">
            Curated collections and seasonal campaigns. Every purchase is protected by escrow, with
            manual payment verification by our admin team.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button href="/catalog" size="lg">
              Browse the full catalog
              <IconArrowRight className="size-4" aria-hidden="true" />
            </Button>
            <Button href="/become-seller" variant="outline" size="lg">
              Sell in a campaign
            </Button>
          </div>
        </div>
      </section>

      {/* Campaign tiles */}
      <section className="mt-10">
        <h2 className="em-section-title">Featured collections</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {campaigns.map((campaign) => (
            <Link
              key={campaign.title}
              href={campaign.href}
              className="focus-ring group em-card flex flex-col p-5 transition duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-lift"
            >
              <div className="flex items-center justify-between">
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand-light text-brand-dark transition group-hover:bg-brand group-hover:text-white">
                  <campaign.icon className="size-5" aria-hidden="true" />
                </span>
                <Badge tone={campaign.tone}>{campaign.badge}</Badge>
              </div>
              <h3 className="mt-4 text-base font-bold text-ink group-hover:text-brand-dark">
                {campaign.title}
              </h3>
              <p className="mt-1.5 flex-1 text-sm leading-6 text-ink-muted">{campaign.description}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-dark transition group-hover:gap-2">
                Explore
                <IconArrowRight className="size-4" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Always-on seller offer */}
      <section className="mt-10 overflow-hidden rounded-3xl bg-brand-dark px-6 py-8 text-white sm:px-10">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-2xl">
            <Badge tone="gold" className="border-white/20 bg-white/10 text-gold-soft">
              <IconBuildingStore className="size-3" aria-hidden="true" />
              New seller offer
            </Badge>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-white">
              {RULES.commission.hasNewSellerRate
                ? `${formatPercent(RULES.commission.newSellerRate)} commission for your first ${RULES.commission.newSellerWindowDays} days`
                : `${formatPercent(RULES.commission.standardRate)} commission, free listings`}
            </h2>
            <p className="mt-2 text-sm leading-6 text-white/80">
              Free listings, weekly payouts from {formatETB(RULES.payouts.minAmountEtb)} and escrow
              protection that buyers trust. Commission: {RULES.commission.summary}.
            </p>
          </div>
          <Button href="/become-seller" variant="accent" size="lg">
            Apply now
            <IconArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </section>

      {/* Product rows */}
      <div className="mt-12 space-y-12">
        <ProductRow
          title="Featured this season"
          subtitle="Hand-picked listings from the admin team."
          href="/catalog?sort=popular"
          products={featured}
          hideWhenEmpty={false}
        />
        <ProductRow
          title="Culture & Faith"
          subtitle="History, language, heritage and faith resources."
          href="/category/culture-faith"
          products={culture.items}
        />
        <ProductRow
          title="Diaspora picks"
          subtitle="Remote-friendly products and services for Ethiopians abroad."
          href="/diaspora"
          products={diaspora.items}
        />
        <ProductRow
          title="Website packs"
          subtitle="Fixed-scope websites with clear deliverables."
          href="/catalog?type=WEBSITE_PACK"
          products={websites}
        />
        <ProductRow
          title="Preorders"
          subtitle="Reserve upcoming releases with escrow protection."
          href="/catalog?type=PREORDER"
          products={preorders}
        />
      </div>

      <div className="mt-10 grid gap-4 rounded-2xl border border-line bg-white p-5 text-sm text-ink-muted shadow-card sm:grid-cols-3">
        <p className="flex items-start gap-2">
          <IconShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
          Every campaign order is held in escrow until delivery is confirmed.
        </p>
        <p className="flex items-start gap-2">
          <IconRosetteDiscountCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
          Listings are reviewed by a human before appearing in a campaign.
        </p>
        <p className="flex items-start gap-2">
          <IconWallet className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
          Sellers receive weekly payouts after escrow release.
        </p>
      </div>
    </div>
  );
}
