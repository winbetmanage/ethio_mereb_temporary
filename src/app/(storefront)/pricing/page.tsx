import type { Metadata } from "next";
import Link from "next/link";
import {
  IconArrowRight,
  IconBuildingStore,
  IconCalendarClock,
  IconCircleCheck,
  IconCoin,
  IconPercentage,
  IconRosetteDiscountCheck,
  IconShieldCheck,
  IconWallet,
} from "@tabler/icons-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EarningsEstimator } from "@/components/seller/EarningsEstimator";
import { getMarketplaceRules } from "@/server/services/settings.service";
import { formatETB, formatPercent, toRateString } from "@/lib/utils/money";
import { calculateCommission } from "@/lib/utils/pricing";

export const metadata: Metadata = {
  title: "Pricing, fees & payouts",
  description:
    "Transparent Ethiomereb pricing: one commission on each sale, free listings and weekly payouts.",
};

const SAMPLES = ["500", "1500", "5000", "10000"];

export default async function PricingPage() {
  const RULES = await getMarketplaceRules();
  const STANDARD_RATE = toRateString(RULES.commission.standardRate);
  const NEW_SELLER_RATE = toRateString(RULES.commission.newSellerRate);
  const { hasNewSellerRate } = RULES.commission;

  return (
    <div className="em-page py-10 sm:py-14">
      {/* Hero */}
      <section className="mx-auto max-w-3xl text-center">
        <Badge tone="brand" dot>
          Transparent pricing
        </Badge>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          Simple fees. Fair pay. No surprises.
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-base leading-7 text-ink-muted">
          Listing on {RULES.brand.name} is free and buyers never pay a platform fee on top of the listed
          price. We only earn when you make a sale.
        </p>
      </section>

      {/* Headline cards */}
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        <div className="em-card p-6">
          <span className="flex size-10 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
            <IconPercentage className="size-5" aria-hidden="true" />
          </span>
          <p className="mt-4 text-3xl font-extrabold tracking-tight text-ink">
            {formatPercent(RULES.commission.standardRate)}
          </p>
          <p className="mt-1 text-sm font-semibold text-ink">Standard commission</p>
          <p className="mt-1.5 text-sm leading-6 text-ink-muted">
            Deducted from each sale
            {hasNewSellerRate ? ` after your first ${RULES.commission.newSellerWindowDays} days` : ""}. The buyer
            always pays exactly the price you list.
          </p>
        </div>

        {hasNewSellerRate ? (
        <div className="em-card border-brand/30 p-6 ring-1 ring-brand/15">
          <div className="flex items-start justify-between gap-2">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand text-white">
              <IconBuildingStore className="size-5" aria-hidden="true" />
            </span>
            <Badge tone="gold">New sellers</Badge>
          </div>
          <p className="mt-4 text-3xl font-extrabold tracking-tight text-ink">
            {formatPercent(RULES.commission.newSellerRate)}
          </p>
          <p className="mt-1 text-sm font-semibold text-ink">
            For your first {RULES.commission.newSellerWindowDays} days
          </p>
          <p className="mt-1.5 text-sm leading-6 text-ink-muted">
            The lower rate applies automatically from your seller approval date, then switches to the
            standard rate.
          </p>
        </div>
        ) : null}

        <div className="em-card p-6">
          <span className="flex size-10 items-center justify-center rounded-xl bg-accent-soft text-accent-dark">
            <IconCoin className="size-5" aria-hidden="true" />
          </span>
          <p className="mt-4 text-3xl font-extrabold tracking-tight text-ink">
            ETB {RULES.listing.feeEtb}
          </p>
          <p className="mt-1 text-sm font-semibold text-ink">Listing fee</p>
          <p className="mt-1.5 text-sm leading-6 text-ink-muted">
            Publish as many approved listings as you like — digital downloads, service packs, website packs
            and preorders.
          </p>
        </div>
      </div>

      {/* Examples + estimator */}
      <div className="mt-10 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="em-card overflow-hidden">
          <div className="border-b border-line px-5 py-4 sm:px-6">
            <h2 className="text-base font-bold text-ink">What you keep on a sale</h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              Exact numbers using the same calculation as order checkout — no rounding surprises.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-surface-muted/60 text-xs uppercase tracking-wide text-ink-faint">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold sm:px-6">
                    Sale price
                  </th>
                  {hasNewSellerRate ? (
                  <th scope="col" className="px-5 py-3 font-semibold">
                    New seller ({formatPercent(RULES.commission.newSellerRate)})
                  </th>
                  ) : null}
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Standard ({formatPercent(RULES.commission.standardRate)})
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {SAMPLES.map((price) => {
                  const newSeller = calculateCommission(price, NEW_SELLER_RATE);
                  const standard = calculateCommission(price, STANDARD_RATE);
                  return (
                    <tr key={price}>
                      <td className="px-5 py-3.5 font-semibold tabular-nums text-ink sm:px-6">
                        {formatETB(price)}
                      </td>
                      {hasNewSellerRate ? (
                      <td className="px-5 py-3.5">
                        <p className="font-bold tabular-nums text-brand-dark">
                          {formatETB(newSeller.sellerEarningText)}
                        </p>
                        <p className="text-xs text-ink-faint">
                          fee {formatETB(newSeller.platformFeeText)}
                        </p>
                      </td>
                      ) : null}
                      <td className="px-5 py-3.5">
                        <p className="font-bold tabular-nums text-ink">
                          {formatETB(standard.sellerEarningText)}
                        </p>
                        <p className="text-xs text-ink-faint">
                          fee {formatETB(standard.platformFeeText)}
                        </p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="border-t border-line bg-surface-muted/40 px-5 py-3 text-xs text-ink-muted sm:px-6">
            Listings are priced between {formatETB(RULES.pricing.minProductPriceEtb)} and{" "}
            {formatETB(RULES.pricing.maxProductPriceEtb)}. VAT is included in listed prices in the MVP.
          </p>
        </section>

        <div className="space-y-4">
          <EarningsEstimator commissionRate={STANDARD_RATE} isNewSeller={false} />
          {hasNewSellerRate ? <EarningsEstimator commissionRate={NEW_SELLER_RATE} isNewSeller /> : null}
        </div>
      </div>

      {/* Payouts & KYC */}
      <div className="mt-10 grid gap-5 md:grid-cols-2">
        <section className="em-card p-6">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
              <IconWallet className="size-5" aria-hidden="true" />
            </span>
            <h2 className="text-base font-bold text-ink">Payouts</h2>
          </div>
          <ul className="mt-4 space-y-3 text-sm text-ink-muted">
            <li className="flex items-start gap-2.5">
              <IconCircleCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-ink">Weekly batches.</strong> Payout requests are
                reviewed and processed by the admin team every week.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <IconCircleCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-ink">
                  Minimum {formatETB(RULES.payouts.minAmountEtb)}.
                </strong>{" "}
                Request up to your available balance once your released earnings reach the minimum.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <IconCircleCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-ink">One request at a time.</strong> You can have{" "}
                {RULES.payouts.maxPendingRequestsPerSeller} pending payout request; it is paid to your{" "}
                {RULES.payouts.accountText} account.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <IconCircleCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-ink">Escrow first.</strong> Earnings become
                withdrawable only after escrow is released — when the buyer confirms delivery or the{" "}
                {RULES.escrow.holdAdjective} window passes.
              </span>
            </li>
          </ul>
        </section>

        <section className="em-card p-6">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-accent-soft text-accent-dark">
              <IconRosetteDiscountCheck className="size-5" aria-hidden="true" />
            </span>
            <h2 className="text-base font-bold text-ink">KYC verification</h2>
          </div>
          <p className="mt-3 text-sm leading-6 text-ink-muted">
            To keep the marketplace safe, we verify seller identity when either threshold is reached —
            whichever comes first:
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-line bg-surface-muted/50 p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-faint">
                <IconCoin className="size-3.5" aria-hidden="true" />
                Lifetime sales
              </p>
              <p className="mt-1.5 text-xl font-extrabold tabular-nums text-ink">
                {formatETB(RULES.kyc.lifetimeSalesThresholdEtb)}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">released through escrow</p>
            </div>
            <div className="rounded-2xl border border-line bg-surface-muted/50 p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-faint">
                <IconCalendarClock className="size-3.5" aria-hidden="true" />
                Payout count
              </p>
              <p className="mt-1.5 text-xl font-extrabold tabular-nums text-ink">
                {RULES.kyc.payoutCountThreshold}rd payout
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">first two are open</p>
            </div>
          </div>
          <p className="mt-4 text-xs leading-5 text-ink-muted">
            Submit a national ID, passport, driver&apos;s licence or Kebele ID from your Verification page.
            An admin reviews it before your next payout is processed.
          </p>
        </section>
      </div>

      {/* CTA */}
      <section className="mt-10 flex flex-col items-center gap-4 rounded-3xl border border-line bg-white px-6 py-8 text-center shadow-card sm:flex-row sm:justify-between sm:text-left">
        <div className="flex items-start gap-3">
          <IconShieldCheck className="mt-0.5 size-6 shrink-0 text-brand" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-bold text-ink">Ready to start selling?</h2>
            <p className="mt-1 text-sm text-ink-muted">
              Applications take a few minutes. Listings are free and reviewed by a human.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button href="/become-seller" size="lg">
            Become a seller
            <IconArrowRight className="size-4" aria-hidden="true" />
          </Button>
          <Button href="/seller-guide" variant="outline" size="lg">
            Seller guide
          </Button>
        </div>
      </section>

      <p className="mt-6 text-center text-xs text-ink-muted">
        Questions about fees? Read the{" "}
        <Link href="/legal/seller-terms" className="em-link">
          Seller Terms
        </Link>{" "}
        or{" "}
        <Link href="/contact" className="em-link">
          contact support
        </Link>
        .
      </p>
    </div>
  );
}
