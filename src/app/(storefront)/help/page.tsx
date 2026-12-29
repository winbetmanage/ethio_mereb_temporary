import type { Metadata } from "next";
import Link from "next/link";
import {
  IconArrowRight,
  IconBuildingStore,
  IconChevronDown,
  IconCreditCard,
  IconHelpCircle,
  IconLock,
  IconPackage,
  IconRosetteDiscountCheck,
  IconShieldCheck,
  IconShieldExclamation,
  IconUsers,
  IconWallet,
} from "@tabler/icons-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { getMarketplaceRules, type MarketplaceRules } from "@/server/services/settings.service";
import { formatETB } from "@/lib/utils/money";

export const metadata: Metadata = {
  title: "Help & FAQ",
  description:
    "Answers about buying, manual payments, escrow, disputes, delivery, selling, payouts and KYC on Ethiomereb.",
};

interface FaqItem {
  question: string;
  answer: React.ReactNode;
}

interface FaqSection {
  id: string;
  title: string;
  description: string;
  icon: typeof IconHelpCircle;
  items: FaqItem[];
}

const getSections = (RULES: MarketplaceRules): FaqSection[] => [
  {
    id: "escrow",
    title: "Escrow protection",
    description: "How your money is held and released.",
    icon: IconShieldCheck,
    items: [
      {
        question: "What is escrow and why does it matter?",
        answer: (
          <>
            Escrow means {RULES.brand.name} holds your payment after an admin confirms it and only
            releases it to the seller when you confirm delivery — or after the{" "}
            {RULES.escrow.holdAdjective} window passes without a dispute. If something goes
            wrong, you can ask for a refund and the funds stay frozen until an admin resolves the case.
          </>
        ),
      },
      {
        question: "When is my payment considered received?",
        answer: (
          <>
            After you place an order, your payment proof is queued for manual review. An admin checks the
            transaction ID or screenshot and the amount. When approved, the order moves into escrow, digital
            downloads unlock and the seller is notified to deliver any service items.
          </>
        ),
      },
      {
        question: "When does the seller get paid?",
        answer: (
          <>
            When every item in the order is delivered and you confirm delivery, escrow releases
            immediately. If you don&apos;t confirm or ask for a refund within{" "}
            {RULES.escrow.holdText} of the order being fully delivered, escrow becomes
            eligible for automatic release.
          </>
        ),
      },
      {
        question: "What happens if I ask for a refund?",
        answer: (
          <>
            Escrow is frozen immediately and the seller cannot be paid. You describe the problem and can
            attach evidence. An admin reviews the order, the delivery and both sides, then either refunds
            you or releases the funds to the seller. The decision is recorded in the audit log.
          </>
        ),
      },
    ],
  },
  {
    id: "payments",
    title: "Payments & checkout",
    description: "How to send the money and what happens next.",
    icon: IconCreditCard,
    items: [
      {
        question: "Which payment methods can I use?",
        answer: (
          <>
            You can pay with{" "}
            {RULES.payment.text}. Send the exact order total to the account shown at checkout, then give
            us the transaction ID or a clear screenshot.
          </>
        ),
      },
      {
        question: "Is there a buyer fee?",
        answer: (
          <>
            No. You pay the listed price. Our commission is taken from the seller&apos;s side.
          </>
        ),
      },
      {
        question: "My payment proof was rejected — what now?",
        answer: (
          <>
            You will see the reason on your order page. Check that the reference, amount and receipt match
            the transfer, then submit a new proof from the order page. Nothing is released to the seller
            while the order is unpaid.
          </>
        ),
      },
      {
        question: "Can I cancel an order?",
        answer: (
          <>
            Orders awaiting payment or under review can be left unpaid — they never enter escrow. Once
            payment is confirmed and funds are in escrow, contact support or ask for a refund if delivery
            cannot happen. Admin will resolve it according to the refund policy.
          </>
        ),
      },
    ],
  },
  {
    id: "orders",
    title: "Orders, delivery & downloads",
    description: "What you get after payment is confirmed.",
    icon: IconPackage,
    items: [
      {
        question: "How do digital downloads work?",
        answer: (
          <>
            Digital downloads unlock as soon as an admin confirms your payment. The files appear on your
            order page and in the Downloads tab, and every download is logged to your account. Files are
            stored privately — never share your download links.
          </>
        ),
      },
      {
        question: "How are service packs, website packs and preorders delivered?",
        answer: (
          <>
            After payment is confirmed, the seller delivers through the order page with deliverable files
            and a delivery note. You can review the deliverables and confirm delivery when you are happy.
            Preorders are delivered on or before the release date shown on the listing.
          </>
        ),
      },
      {
        question: "Can I review a product?",
        answer: (
          <>
            Yes. Once an order item is completed, you can leave a 1–5 star review on the order page.
            Reviews are only accepted from buyers with a completed order.
          </>
        ),
      },
    ],
  },
  {
    id: "diaspora",
    title: "Diaspora & remote buyers",
    description: "Ordering from outside Ethiopia.",
    icon: IconUsers,
    items: [
      {
        question: "Can I order from outside Ethiopia?",
        answer: (
          <>
            Yes. Payment is made in ETB using {RULES.payment.text} from an account you control. Diaspora-friendly categories can be delivered remotely — look for the
            diaspora-friendly filter on the catalog or visit the Diaspora page.
          </>
        ),
      },
      {
        question: "Which categories are diaspora-friendly?",
        answer: (
          <>
            Exams &amp; Study, Children &amp; Family, Skills &amp; Career, Money Skills, Culture &amp; Faith,
            Digital &amp; Creative and Directories &amp; Data can all be delivered remotely. Business &amp; Work
            is left out because it can include in-person services.
          </>
        ),
      },
    ],
  },
  {
    id: "selling",
    title: "Selling, payouts & KYC",
    description: "For sellers and applicants.",
    icon: IconBuildingStore,
    items: [
      {
        question: "How do I become a seller?",
        answer: (
          <>
            Create a buyer account, then apply at{" "}
            <Link href="/become-seller" className="em-link">
              Become a seller
            </Link>
            . An admin reviews your store details. Once approved, your account is upgraded to
            the seller dashboard.
          </>
        ),
      },
      {
        question: "What does it cost to sell?",
        answer: (
          <>
            Listing is free (ETB {RULES.listing.feeEtb}). Commission is{" "}
            {RULES.commission.summary}. Prices must be at least{" "}
            {formatETB(RULES.pricing.minProductPriceEtb)}.
          </>
        ),
      },
      {
        question: "When and how do I get paid?",
        answer: (
          <>
            Payouts are batched weekly with a minimum of {formatETB(RULES.payouts.minAmountEtb)} and one
            open request at a time. Request a payout from your Payouts page; an admin approves it and
            records the payment reference.
          </>
        ),
      },
      {
        question: "When is KYC required?",
        answer: (
          <>
            When your lifetime released sales reach {formatETB(RULES.kyc.lifetimeSalesThresholdEtb)} or
            before your {RULES.kyc.payoutCountThreshold}rd payout — whichever comes first. Submit your ID
            on the Verification page and an admin will review it.
          </>
        ),
      },
    ],
  },
  {
    id: "account",
    title: "Account & security",
    description: "Passwords, roles and keeping your account safe.",
    icon: IconLock,
    items: [
      {
        question: "I forgot my password. What do I do?",
        answer: (
          <>
            Automated password reset is not enabled in this version. Contact{" "}
            <Link href="/contact" className="em-link">
              support
            </Link>{" "}
            from the email address on your account and the team will help you regain access.
          </>
        ),
      },
      {
        question: "How do I change my password?",
        answer: (
          <>
            Log in and open{" "}
            <Link href="/account/password" className="em-link">
              Change password
            </Link>
            . You need your current password. Changing it signs out any other devices.
          </>
        ),
      },
      {
        question: "Can I buy and sell with the same account?",
        answer: (
          <>
            Accounts have a single role. When your seller application is approved, your account becomes a
            seller account and manages your store. Admin accounts cannot apply as sellers.
          </>
        ),
      },
      {
        question: "Why was my account suspended?",
        answer: (
          <>
            Suspensions happen when there is a serious or repeated breach of the terms — for example
            fraud, counterfeit listings or abuse. Contact support for a review.
          </>
        ),
      },
    ],
  },
];

export default async function HelpPage() {
  const RULES = await getMarketplaceRules();
  const SECTIONS = getSections(RULES);

  return (
    <div className="em-page py-10 sm:py-14">
      <section className="mx-auto max-w-3xl text-center">
        <Badge tone="brand" dot>
          Help centre
        </Badge>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          How can we help?
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-base leading-7 text-ink-muted">
          Straight answers about escrow, manual payments, delivery, disputes, selling and payouts.
        </p>
      </section>

      {/* Section nav */}
      <nav aria-label="Help topics" className="mt-8 flex flex-wrap justify-center gap-2">
        {SECTIONS.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-ink-muted transition hover:border-brand/40 hover:text-brand-dark"
          >
            <section.icon className="size-3.5" aria-hidden="true" />
            {section.title}
          </a>
        ))}
      </nav>

      <div className="mx-auto mt-10 max-w-3xl space-y-10">
        {SECTIONS.map((section) => (
          <section key={section.id} id={section.id} className="scroll-mt-24">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
                <section.icon className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-lg font-bold text-ink sm:text-xl">{section.title}</h2>
                <p className="text-sm text-ink-muted">{section.description}</p>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {section.items.map((item) => (
                <details
                  key={item.question}
                  className="group rounded-2xl border border-line bg-white px-4 py-3.5 shadow-card open:shadow-lift sm:px-5"
                >
                  <summary className="focus-ring flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg text-sm font-semibold text-ink marker:hidden [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <IconChevronDown
                      className="size-4 shrink-0 text-ink-faint transition group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <div className="mt-3 border-t border-line pt-3 text-sm leading-6 text-ink-muted">
                    {item.answer}
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}

        {/* Safety note */}
        <section className="rounded-2xl border border-accent/30 bg-accent-soft p-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-accent-dark">
            <IconShieldExclamation className="size-5" aria-hidden="true" />
            Protect yourself from off-platform scams
          </h2>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-ink">
            <li className="flex items-start gap-2">
              <IconRosetteDiscountCheck className="mt-0.5 size-4 shrink-0 text-accent-dark" aria-hidden="true" />
              Only send payments to the account details shown on the checkout or order page.
            </li>
            <li className="flex items-start gap-2">
              <IconRosetteDiscountCheck className="mt-0.5 size-4 shrink-0 text-accent-dark" aria-hidden="true" />
              Never pay a seller directly or accept an offer to move a deal off {RULES.brand.name} — you
              lose escrow protection.
            </li>
            <li className="flex items-start gap-2">
              <IconRosetteDiscountCheck className="mt-0.5 size-4 shrink-0 text-accent-dark" aria-hidden="true" />
              Use &ldquo;Report this listing&rdquo; on any product page if something looks wrong.
            </li>
          </ul>
        </section>

        {/* CTA */}
        <section className="flex flex-col items-center justify-between gap-4 rounded-3xl border border-line bg-white px-6 py-7 text-center shadow-card sm:flex-row sm:text-left">
          <div>
            <h2 className="text-lg font-bold text-ink">Still stuck?</h2>
            <p className="mt-1 text-sm text-ink-muted">
              Our support team can help with payments, orders, payouts and account access.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button href="/contact">
              Contact support
              <IconArrowRight className="size-4" aria-hidden="true" />
            </Button>
            <Button href="/legal/refund" variant="outline">
              Refund policy
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
