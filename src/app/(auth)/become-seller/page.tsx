import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  IconAlertCircle,
  IconArrowRight,
  IconBuildingStore,
  IconCircleCheck,
  IconClock,
  IconPercentage,
  IconShieldCheck,
  IconWallet,
} from "@tabler/icons-react";
import { SellerApplicationForm } from "@/components/auth/SellerApplicationForm";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { getMarketplaceRules, type MarketplaceRules } from "@/server/services/settings.service";
import { ROLE_HOME } from "@/lib/auth/guards";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { formatDateTime } from "@/lib/utils/badges";
import { formatETB } from "@/lib/utils/money";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Become a seller",
  description:
    "Apply to sell Ethiopian digital products and fixed-scope service packs on Ethiomereb. Free listings, weekly payouts and escrow protection.",
};

const getBenefits = (RULES: MarketplaceRules) => [
  {
    icon: IconPercentage,
    title: "One simple commission",
    body: `${RULES.commission.summary} of each sale. No listing fee, no hidden charges — the buyer always pays the listed price.`,
  },
  {
    icon: IconShieldCheck,
    title: "Escrow protection for both sides",
    body: `Buyers pay first and funds are held by the platform. You deliver with confidence, and escrow releases after the buyer confirms or the ${RULES.escrow.holdAdjective} window ends.`,
  },
  {
    icon: IconWallet,
    title: `Weekly payouts from ${formatETB(RULES.payouts.minAmountEtb)}`,
    body: `Withdraw to ${RULES.payouts.accountText}. Payouts are made once a week.`,
  },
  {
    icon: IconBuildingStore,
    title: "Free listings, fair review",
    body: "Publish digital downloads, fixed-scope service packs, website packs and preorders. Every listing is reviewed by a human before it goes live.",
  },
];

export default async function BecomeSellerPage() {
  const RULES = await getMarketplaceRules();
  const BENEFITS = getBenefits(RULES);
  const session = await getSession();

  // -------------------------------------------------------------------------
  // Anonymous visitor → marketing + login / register CTAs
  // -------------------------------------------------------------------------
  if (!session) {
    return (
      <div className="space-y-8">
        <div className="text-center">
          <Badge tone="brand" dot>
            Sell on {RULES.brand.name}
          </Badge>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            Turn your skills into income
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-ink-muted sm:text-base">
            Join Ethiopian creators, designers and developers selling digital products and fixed-scope
            services. Fair commission, free listings and escrow-protected payments.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Button href="/login?next=%2Fbecome-seller" size="lg">
              Log in to apply
              <IconArrowRight className="size-4" aria-hidden="true" />
            </Button>
            <Button href="/register?type=seller" variant="outline" size="lg">
              Create a seller account
            </Button>
          </div>
          <p className="mt-3 text-xs text-ink-muted">
            Accounts are free. If you already have a buyer account, log in to apply.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {BENEFITS.map((benefit) => (
            <div key={benefit.title} className="em-card p-5">
              <span className="flex size-10 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
                <benefit.icon className="size-5" aria-hidden="true" />
              </span>
              <h2 className="mt-3 text-sm font-bold text-ink">{benefit.title}</h2>
              <p className="mt-1 text-sm leading-6 text-ink-muted">{benefit.body}</p>
            </div>
          ))}
        </div>

        <div className="text-center">
          <Link href="/seller-guide" className="em-link text-sm">
            Read the full seller guide
          </Link>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Admins cannot apply
  // -------------------------------------------------------------------------
  if (session.role === "ADMIN") {
    return (
      <StatusCard
        icon={<IconAlertCircle className="size-6 text-accent-dark" aria-hidden="true" />}
        tone="accent"
        title="Admin accounts can't apply as sellers"
        body="For separation of duties, admin accounts cannot open a seller store. Use a separate buyer account to sell on Ethiomereb."
        actions={<Button href="/admin">Go to admin console</Button>}
      />
    );
  }

  // Sellers manage their store, and any re-application, from their dashboard.
  if (session.role === "SELLER" && session.sellerId) redirect(ROLE_HOME.SELLER);

  const seller = await prisma.sellerProfile.findUnique({
    where: { userId: session.id },
    select: {
      id: true,
      storeName: true,
      tagline: true,
      bio: true,
      region: true,
      city: true,
      phone: true,
      status: true,
      rejectionReason: true,
      createdAt: true,
      approvedAt: true,
    },
  });

  // -------------------------------------------------------------------------
  // Approved seller
  // -------------------------------------------------------------------------
  if (seller?.status === "APPROVED") {
    return (
      <StatusCard
        icon={<IconCircleCheck className="size-6 text-brand-dark" aria-hidden="true" />}
        tone="brand"
        title={`${seller.storeName} is live`}
        body={`Your seller account was approved${
          seller.approvedAt ? ` on ${formatDateTime(seller.approvedAt)}` : ""
        }. Our commission is ${RULES.commission.summary}.`}
        actions={
          <>
            <Button href="/seller-dashboard">Open seller dashboard</Button>
            <Button href="/seller-dashboard/products/new" variant="outline">
              Create a listing
            </Button>
          </>
        }
      />
    );
  }

  // -------------------------------------------------------------------------
  // Suspended seller
  // -------------------------------------------------------------------------
  if (seller?.status === "SUSPENDED") {
    return (
      <StatusCard
        icon={<IconAlertCircle className="size-6 text-danger" aria-hidden="true" />}
        tone="danger"
        title="Your seller account is suspended"
        body="Your store is hidden from buyers and new listings cannot be submitted. Please contact support to resolve the issue."
        actions={
          <>
            <Button href="/contact">Contact support</Button>
            <Button href="/" variant="outline">
              Back to storefront
            </Button>
          </>
        }
      />
    );
  }

  // -------------------------------------------------------------------------
  // Pending review
  // -------------------------------------------------------------------------
  if (seller?.status === "PENDING") {
    return (
      <StatusCard
        icon={<IconClock className="size-6 text-accent-dark" aria-hidden="true" />}
        tone="accent"
        title="Your application is under review"
        body={`We received "${seller.storeName}" on ${formatDateTime(
          seller.createdAt,
        )}. An admin will review your store details shortly. You'll be able to submit products as soon as you're approved.`}
        actions={
          <>
            <Button href="/seller-guide" variant="outline">
              Read the seller guide
            </Button>
            <Button href="/">Back to storefront</Button>
          </>
        }
      />
    );
  }

  // -------------------------------------------------------------------------
  // Rejected → allow re-application with previous details prefilled
  // -------------------------------------------------------------------------
  const isReapplication = seller?.status === "REJECTED";

  return (
    <div className="space-y-6">
      <div className="text-center">
        <p className="em-eyebrow">{isReapplication ? "Re-apply" : "Seller application"}</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          {isReapplication ? "Update and resubmit your application" : "Open your Ethiomereb store"}
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-ink-muted">
          Tell us about your work. Applications are reviewed by a
          person, usually within a couple of working days.
        </p>
      </div>

      {isReapplication && seller?.rejectionReason ? (
        <div className="rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3.5 text-sm text-danger">
          <p className="font-semibold">Why your previous application was not approved</p>
          <p className="mt-1 text-xs leading-5">{seller.rejectionReason}</p>
        </div>
      ) : null}

      <SellerApplicationForm
        commissionSummary={RULES.commission.summary}
        defaults={{
          storeName: seller?.storeName ?? "",
          tagline: seller?.tagline ?? "",
          bio: seller?.bio ?? "",
          region: seller?.region ?? "",
          city: seller?.city ?? "",
          phone: seller?.phone ?? "",
        }}
      />
    </div>
  );
}

function StatusCard({
  icon,
  tone,
  title,
  body,
  actions,
}: {
  icon: React.ReactNode;
  tone: "brand" | "accent" | "danger";
  title: string;
  body: string;
  actions: React.ReactNode;
}) {
  const toneClasses = {
    brand: "border-brand/25 bg-brand-light/50",
    accent: "border-accent/30 bg-accent-soft",
    danger: "border-danger/25 bg-danger-soft",
  } as const;

  return (
    <div className="em-card p-6 text-center sm:p-8">
      <span
        className={`mx-auto flex size-14 items-center justify-center rounded-2xl border ${toneClasses[tone]}`}
      >
        {icon}
      </span>
      <h1 className="mt-4 text-xl font-bold text-ink sm:text-2xl">{title}</h1>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-muted">{body}</p>
      <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">{actions}</div>
    </div>
  );
}
