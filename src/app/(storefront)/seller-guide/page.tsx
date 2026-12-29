import type { Metadata } from "next";
import Link from "next/link";
import {
  IconArrowRight,
  IconBuildingStore,
  IconCalendarClock,
  IconCircleCheck,
  IconCircleX,
  IconClock,
  IconCoin,
  IconFileText,
  IconListCheck,
  IconPackage,
  IconPercentage,
  IconRosetteDiscountCheck,
  IconShieldCheck,
  IconUpload,
  IconWallet,
  IconWorldPin,
} from "@tabler/icons-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { getMarketplaceRules, type MarketplaceRules } from "@/server/services/settings.service";
import { formatETB } from "@/lib/utils/money";

export const metadata: Metadata = {
  title: "Seller guide",
  description:
    "Everything you need to sell on Ethiomereb: applying, creating listings, fixed-scope packs, delivery, escrow, payouts and KYC.",
};

const getSteps = (RULES: MarketplaceRules) => [
  {
    icon: IconBuildingStore,
    title: "1. Apply for a seller account",
    body: `Create a free buyer account, then submit your store details at Become a seller. An admin reviews every application before your store goes live.`,
    href: "/become-seller",
    linkLabel: "Apply now",
  },
  {
    icon: IconPackage,
    title: "2. Create your first listing",
    body: `Choose a category and product type, add a clear description, images and pricing between ${formatETB(RULES.pricing.minProductPriceEtb)} and ${formatETB(RULES.pricing.maxProductPriceEtb)}. Save a draft or submit for review.`,
    href: "/seller-guide#product-types",
    linkLabel: "Product types",
  },
  {
    icon: IconCircleCheck,
    title: "3. Pass listing review",
    body: "An admin checks your scope, media and files. If something needs changing you'll get specific notes and can edit and resubmit.",
    href: "/seller-guide#review",
    linkLabel: "Review checklist",
  },
  {
    icon: IconUpload,
    title: "4. Deliver when paid",
    body: `Digital files unlock automatically once payment is confirmed. For service, website and preorder packs, deliver through the order page with files and a delivery note.`,
    href: "/seller-guide#delivery",
    linkLabel: "Delivery rules",
  },
  {
    icon: IconWallet,
    title: "5. Get paid weekly",
    body: `Escrow releases when the buyer confirms or after the ${RULES.escrow.holdAdjective} window. Request payouts from ${formatETB(RULES.payouts.minAmountEtb)} to ${RULES.payouts.accountText}.`,
    href: "/seller-guide#payouts",
    linkLabel: "Payouts & KYC",
  },
];

const PRODUCT_TYPE_GUIDE = [
  {
    icon: IconFileText,
    title: "Digital Download",
    body: "Ready-made files the buyer downloads. Attach at least one private file (ZIP, PDF, design source, video, etc.). Delivery is instant once payment is verified.",
  },
  {
    icon: IconListCheck,
    title: "Service Pack",
    body: "A fixed-scope service with a clear summary, deliverables list, delivery days, included revisions and an optional support period.",
  },
  {
    icon: IconWorldPin,
    title: "Website Pack",
    body: "A fixed-scope website build. Define page count, feature list, deliverables, delivery time and what the buyer must provide.",
  },
  {
    icon: IconCalendarClock,
    title: "Preorder",
    body: "Reserve an upcoming release. Set a release date and scope; the buyer's funds stay in escrow until delivery is confirmed.",
  },
];

const CHECKLIST = [
  "Title and short description are specific and honest about what is included.",
  "Fixed-scope listings list concrete deliverables — no vague promises.",
  "You own or have the right to sell every file, image, font and asset.",
  "Images are clear, relevant and do not show watermarks you don't own.",
  "Delivery days and revision counts are realistic and match your capacity.",
  "No contact details, external payment links or off-platform requests in the listing.",
];

const DELIVERY_RULES = [
  {
    icon: IconUpload,
    title: "Give them something they can use",
    body: "Each order item needs at least one deliverable file or a clear delivery note describing what was delivered and how to access it.",
  },
  {
    icon: IconClock,
    title: "Deliver on time",
    body: "Deliver within the delivery days shown on your listing. Delays frustrate buyers and can lead to disputes.",
  },
  {
    icon: IconListCheck,
    title: "Stay inside the fixed scope",
    body: "Deliver what the listing promised. Extra work can be offered as a separate listing or declined politely.",
  },
  {
    icon: IconShieldCheck,
    title: "Keep conversations on-platform",
    body: "Order pages, delivery notes and disputes are the record we use to resolve problems fairly. Off-platform deals are not protected by escrow.",
  },
];

export default async function SellerGuidePage() {
  const RULES = await getMarketplaceRules();
  const STEPS = getSteps(RULES);

  return (
    <div className="em-page py-10 sm:py-14">
      <section className="mx-auto max-w-3xl text-center">
        <Badge tone="brand" dot>
          Seller guide
        </Badge>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          How selling on {RULES.brand.name} works
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-base leading-7 text-ink-muted">
          From application to your first payout — here is everything you need to know about listing,
          delivery, escrow and getting paid.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Button href="/become-seller" size="lg">
            Become a seller
            <IconArrowRight className="size-4" aria-hidden="true" />
          </Button>
          <Button href="/pricing" variant="outline" size="lg">
            See fees &amp; payouts
          </Button>
        </div>
      </section>

      {/* Steps */}
      <section className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {STEPS.map((step) => (
          <div key={step.title} className="em-card flex flex-col p-5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
              <step.icon className="size-5" aria-hidden="true" />
            </span>
            <h2 className="mt-3 text-base font-bold text-ink">{step.title}</h2>
            <p className="mt-1.5 flex-1 text-sm leading-6 text-ink-muted">{step.body}</p>
            <Link href={step.href} className="em-link mt-3 inline-flex items-center gap-1 text-sm">
              {step.linkLabel}
              <IconArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        ))}
        <div className="flex flex-col justify-between rounded-2xl bg-brand-dark p-5 text-white">
          <div>
            <IconPercentage className="size-6 text-gold-soft" aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold text-white">Commission that rewards new sellers</h2>
            <p className="mt-1.5 text-sm leading-6 text-white/80">
              Our commission on each sale is {RULES.commission.summary}. You keep the rest. Listings are
              always free.
            </p>
          </div>
          <Link
            href="/pricing"
            className="focus-ring mt-4 inline-flex items-center gap-1 rounded-lg text-sm font-semibold text-gold-soft hover:underline"
          >
            Full pricing breakdown
            <IconArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Product types */}
      <section id="product-types" className="mt-14 scroll-mt-24">
        <p className="em-eyebrow">What you can sell</p>
        <h2 className="em-section-title mt-1">Four product types, one escrow flow</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PRODUCT_TYPE_GUIDE.map((type) => (
            <div key={type.title} className="em-card p-5">
              <span className="flex size-10 items-center justify-center rounded-xl bg-accent-soft text-accent-dark">
                <type.icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-3 text-sm font-bold text-ink">{type.title}</h3>
              <p className="mt-1.5 text-xs leading-5 text-ink-muted">{type.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Review checklist */}
      <section id="review" className="mt-14 scroll-mt-24 grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="em-card p-6">
          <span className="flex size-10 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
            <IconRosetteDiscountCheck className="size-5" aria-hidden="true" />
          </span>
          <h2 className="mt-3 text-lg font-bold text-ink">Listing review checklist</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Every new or edited listing is reviewed before it goes live. Tick these off before you submit:
          </p>
          <ul className="mt-4 space-y-2.5">
            {CHECKLIST.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm leading-6 text-ink">
                <IconCircleCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-brand/25 bg-brand-light/50 p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-brand-dark">
              <IconCircleCheck className="size-4" aria-hidden="true" />
              Approved
            </h3>
            <p className="mt-1.5 text-sm leading-6 text-ink-muted">
              Your listing appears on the storefront and buyers can add it to their cart immediately.
            </p>
          </div>
          <div className="rounded-2xl border border-accent/30 bg-accent-soft p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-accent-dark">
              <IconClock className="size-4" aria-hidden="true" />
              Changes requested
            </h3>
            <p className="mt-1.5 text-sm leading-6 text-ink-muted">
              The reviewer leaves specific notes. Edit the listing from your Products page and resubmit —
              there is no penalty for resubmitting.
            </p>
          </div>
          <div className="rounded-2xl border border-danger/25 bg-danger-soft p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-danger">
              <IconCircleX className="size-4" aria-hidden="true" />
              Rejected
            </h3>
            <p className="mt-1.5 text-sm leading-6 text-ink-muted">
              The listing breaks the rules (for example prohibited content, counterfeit work or misleading
              claims). Read the notes and resubmit only once the issue is fixed.
            </p>
          </div>
        </div>
      </section>

      {/* Delivery */}
      <section id="delivery" className="mt-14 scroll-mt-24">
        <p className="em-eyebrow">Fulfilment</p>
        <h2 className="em-section-title mt-1">Delivering orders</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {DELIVERY_RULES.map((rule) => (
            <div key={rule.title} className="em-card p-5">
              <rule.icon className="size-5 text-brand" aria-hidden="true" />
              <h3 className="mt-3 text-sm font-bold text-ink">{rule.title}</h3>
              <p className="mt-1.5 text-xs leading-5 text-ink-muted">{rule.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Escrow & payouts */}
      <section id="payouts" className="mt-14 scroll-mt-24 grid gap-6 lg:grid-cols-2">
        <div className="em-card p-6">
          <span className="flex size-10 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
            <IconShieldCheck className="size-5" aria-hidden="true" />
          </span>
          <h2 className="mt-3 text-lg font-bold text-ink">How escrow protects you</h2>
          <ul className="mt-4 space-y-3 text-sm leading-6 text-ink-muted">
            <li className="flex items-start gap-2.5">
              <IconCircleCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
              <span>
                Buyers must submit payment proof first. An admin verifies the reference and receipt before
                the order is marked as paid.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <IconCircleCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
              <span>
                Funds are held by {RULES.brand.name} — you can see them under &ldquo;Pending in
                escrow&rdquo; — and you are never asked to pay a buyer directly.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <IconCircleCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
              <span>
                Once every item is delivered, the buyer has {RULES.escrow.holdText} to
                confirm or ask for a refund. If they do neither, escrow auto-releases.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <IconCircleCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
              <span>
                If a buyer asks for a refund, escrow is frozen while an admin reviews the evidence from both
                sides.
              </span>
            </li>
          </ul>
        </div>

        <div className="em-card p-6">
          <span className="flex size-10 items-center justify-center rounded-xl bg-accent-soft text-accent-dark">
            <IconCoin className="size-5" aria-hidden="true" />
          </span>
          <h2 className="mt-3 text-lg font-bold text-ink">Payouts &amp; KYC</h2>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-surface-muted/50 px-4 py-3">
              <dt className="text-xs text-ink-muted">Payout schedule</dt>
              <dd className="mt-0.5 font-bold text-ink">Weekly batches</dd>
            </div>
            <div className="rounded-xl border border-line bg-surface-muted/50 px-4 py-3">
              <dt className="text-xs text-ink-muted">Minimum payout</dt>
              <dd className="mt-0.5 font-bold text-ink">{formatETB(RULES.payouts.minAmountEtb)}</dd>
            </div>
            <div className="rounded-xl border border-line bg-surface-muted/50 px-4 py-3">
              <dt className="text-xs text-ink-muted">KYC threshold (sales)</dt>
              <dd className="mt-0.5 font-bold text-ink">
                {formatETB(RULES.kyc.lifetimeSalesThresholdEtb)}
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-surface-muted/50 px-4 py-3">
              <dt className="text-xs text-ink-muted">KYC threshold (payouts)</dt>
              <dd className="mt-0.5 font-bold text-ink">
                Before the {RULES.kyc.payoutCountThreshold}rd payout
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-xs leading-5 text-ink-muted">
            You can request a payout from the Payouts page once your available balance reaches{" "}
            {formatETB(RULES.payouts.minAmountEtb)}. Only one request can be open at a time. If KYC is
            required, submit your ID on the Verification page — an admin reviews it before the payout is
            processed.
          </p>
          <p className="mt-3 text-xs text-ink-muted">
            Commission: {RULES.commission.summary}.
          </p>
        </div>
      </section>

      {/* CTA */}
      <section className="mt-12 flex flex-col items-center justify-between gap-4 rounded-3xl border border-line bg-white px-6 py-8 text-center shadow-card sm:flex-row sm:text-left">
        <div>
          <h2 className="text-xl font-bold text-ink">Ready to open your store?</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Apply in a few minutes. Questions first?{" "}
            <Link href="/contact" className="em-link">
              Talk to support
            </Link>
            .
          </p>
        </div>
        <Button href="/become-seller" size="lg">
          Start your application
          <IconArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </section>
    </div>
  );
}
