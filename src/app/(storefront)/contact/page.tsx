import type { Metadata } from "next";
import Link from "next/link";
import {
  IconArrowRight,
  IconBook,
  IconBuildingStore,
  IconClock,
  IconCreditCard,
  IconFlag,
  IconMail,
  IconMessageDots,
  IconPhone,
  IconShieldCheck,
  IconWallet,
} from "@tabler/icons-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MARKETPLACE_RULES } from "@/config/marketplace";
import { formatETB } from "@/lib/utils/money";
import { getSupportContact } from "@/server/services/settings.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact us",
  description:
    "Get in touch with the Ethiomereb team for help with orders, payments, escrow, disputes, selling and payouts.",
};

const RULES = MARKETPLACE_RULES;

const TOPICS = [
  {
    icon: IconCreditCard,
    title: "Payment & checkout",
    body: "Order stuck awaiting payment review, or a payment proof was rejected? Resubmit from the order page first — most issues are missing references or unclear receipts.",
    href: "/help#payments",
    linkLabel: "Payment FAQ",
  },
  {
    icon: IconShieldCheck,
    title: "Escrow & disputes",
    body: "Escrow holds your money until you confirm delivery. If something is wrong with an order, ask for a refund from the order page before the escrow time ends.",
    href: "/help#escrow",
    linkLabel: "How escrow works",
  },
  {
    icon: IconBuildingStore,
    title: "Selling & listings",
    body: "Questions about applying to sell, listing review, delivery rules or commissions? The seller guide and pricing pages cover the whole flow.",
    href: "/seller-guide",
    linkLabel: "Seller guide",
  },
  {
    icon: IconWallet,
    title: "Payouts & KYC",
    body: `Payouts are processed weekly with a minimum of ${formatETB(RULES.payouts.minAmountEtb)}. Need help with a payout, KYC documents or commission?`,
    href: "/help#selling",
    linkLabel: "Payouts & KYC FAQ",
  },
];

export default async function ContactPage() {
  const contact = await getSupportContact();
  const email = contact.email || "support@ethiomereb.com";
  const phone = contact.phone;

  return (
    <div className="em-page py-10 sm:py-14">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-line bg-white p-6 shadow-card sm:p-10">
        <div className="em-bg-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative max-w-2xl">
          <Badge tone="brand" dot>
            Support
          </Badge>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            We&apos;re here to help
          </h1>
          <p className="mt-3 text-base leading-7 text-ink-muted">
            Questions about an order, a payment, escrow or selling on {RULES.brand.name}? Reach the
            team using the details below — include your order number when writing about a specific
            purchase.
          </p>
        </div>
      </section>

      {/* Contact channels */}
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <a
          href={`mailto:${email}`}
          className="focus-ring group em-card flex flex-col p-5 transition duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-lift"
        >
          <span className="flex size-11 items-center justify-center rounded-xl bg-brand-light text-brand-dark transition group-hover:bg-brand group-hover:text-white">
            <IconMail className="size-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-base font-bold text-ink">Email support</h2>
          <p className="mt-1 flex-1 text-sm leading-6 text-ink-muted">
            Best for order issues, payment review questions, disputes and account access.
          </p>
          <span className="mt-3 break-all text-sm font-semibold text-brand-dark">{email}</span>
        </a>

        <div className="em-card flex flex-col p-5">
          <span className="flex size-11 items-center justify-center rounded-xl bg-accent-soft text-accent-dark">
            <IconPhone className="size-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-base font-bold text-ink">Phone &amp; Telebirr</h2>
          <p className="mt-1 flex-1 text-sm leading-6 text-ink-muted">
            Call or send a message during working hours (Monday–Saturday, 9:00–18:00 EAT).
          </p>
          <span className="mt-3 text-sm font-semibold text-brand-dark">
            {phone || "See payment details at checkout"}
          </span>
        </div>

        <div className="em-card flex flex-col p-5">
          <span className="flex size-11 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
            <IconClock className="size-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-base font-bold text-ink">Response times</h2>
          <p className="mt-1 flex-1 text-sm leading-6 text-ink-muted">
            Manual payment proofs are reviewed by an admin team, usually within one working day.
            Refund requests are reviewed carefully and may take longer.
          </p>
          <span className="mt-3 text-sm font-semibold text-ink">Within 1 working day</span>
        </div>
      </div>

      {/* Popular topics */}
      <section className="mt-12">
        <p className="em-eyebrow">Before you write</p>
        <h2 className="em-section-title mt-1">Answers to common questions</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {TOPICS.map((topic) => (
            <Link
              key={topic.title}
              href={topic.href}
              className="focus-ring group em-card flex items-start gap-4 p-5 transition duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-lift"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand-dark transition group-hover:bg-brand group-hover:text-white">
                <topic.icon className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-ink group-hover:text-brand-dark">
                  {topic.title}
                </span>
                <span className="mt-1 block text-xs leading-5 text-ink-muted">{topic.body}</span>
                <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-dark transition group-hover:gap-2">
                  {topic.linkLabel}
                  <IconArrowRight className="size-3.5" aria-hidden="true" />
                </span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* What to include + quick links */}
      <div className="mt-12 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="em-card p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <IconMessageDots className="size-5 text-brand" aria-hidden="true" />
            What to include in your message
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm leading-6 text-ink-muted">
            <li className="flex items-start gap-2.5">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-ink">Order number</strong> (for example{" "}
                <span className="font-mono text-xs">EM-20260101-XXXX</span>) and the email on your
                account.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-ink">Payment details</strong> — the transaction
                reference and a clear receipt if your question is about a payment under review.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-ink">Screenshots</strong> of any error or
                delivery issue. Never send your password.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
              <span>
                For a listing problem, use{" "}
                <strong className="font-semibold text-ink">&ldquo;Report this listing&rdquo;</strong>{" "}
                on the product page so moderators get the product details automatically.
              </span>
            </li>
          </ul>
        </section>

        <aside className="space-y-3">
          <Link
            href="/help"
            className="focus-ring group flex items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-4 shadow-card transition hover:border-brand/30"
          >
            <span className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-lg bg-brand-light text-brand-dark">
                <IconBook className="size-4" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-ink">Help &amp; FAQ</span>
                <span className="block text-xs text-ink-muted">Quick answers on every topic</span>
              </span>
            </span>
            <IconArrowRight className="size-4 text-ink-faint transition group-hover:translate-x-0.5 group-hover:text-brand-dark" aria-hidden="true" />
          </Link>

          <Link
            href="/legal/refund"
            className="focus-ring group flex items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-4 shadow-card transition hover:border-brand/30"
          >
            <span className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-lg bg-accent-soft text-accent-dark">
                <IconFlag className="size-4" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-ink">Refund &amp; dispute policy</span>
                <span className="block text-xs text-ink-muted">When refunds are issued</span>
              </span>
            </span>
            <IconArrowRight className="size-4 text-ink-faint transition group-hover:translate-x-0.5 group-hover:text-brand-dark" aria-hidden="true" />
          </Link>

          <div className="rounded-2xl border border-brand/20 bg-brand-light/50 p-4 text-xs leading-5 text-brand-dark">
            <p className="flex items-center gap-1.5 font-semibold">
              <IconShieldCheck className="size-4" aria-hidden="true" />
              Stay safe
            </p>
            <p className="mt-1.5">
              {RULES.brand.name} staff will never ask for your password or ask you to pay a seller
              outside the platform. Only use the payment details shown on your checkout or order page.
            </p>
          </div>

          <div className="pt-1 text-center">
            <Button href="/become-seller" variant="outline" size="sm">
              Want to sell? Apply here
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
}
