import type { Metadata } from "next";
import Link from "next/link";
import { IconArrowRight, IconShieldCheck, IconWallet } from "@tabler/icons-react";
import { LoginForm } from "@/components/auth/LoginForm";
import { MARKETPLACE_RULES } from "@/config/marketplace";
import { redirectIfAuthenticated, sanitizeNextPath } from "@/lib/auth/guards";
import { getMarketplaceRules } from "@/server/services/settings.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Log in",
  description: "Sign in to your Ethiomereb buyer, seller or admin account.",
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : undefined;
  const next = rawNext ? sanitizeNextPath(rawNext, "") : "";
  const safeNext = next && next !== "/" ? next : undefined;

  await redirectIfAuthenticated(safeNext);
  const rules = await getMarketplaceRules();

  return (
    <div className="space-y-6">
      <div className="text-center">
        <p className="em-eyebrow">Welcome back</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Log in to {MARKETPLACE_RULES.brand.name}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-muted">
          Track orders, manage payouts or review the admin queues — all accounts sign in here.
        </p>
      </div>

      <div className="em-card p-5 sm:p-7">
        <LoginForm next={safeNext} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-white px-4 py-3.5">
          <IconShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-ink">Buyer protection</p>
            <p className="mt-0.5 text-xs leading-5 text-ink-muted">
              Payments are held in escrow until you confirm delivery.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-white px-4 py-3.5">
          <IconWallet className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-ink">Selling on Ethiomereb?</p>
            <p className="mt-0.5 text-xs leading-5 text-ink-muted">
              Listing is free. Commission: {rules.commission.summary}.{" "}
              <Link href="/become-seller" className="em-link inline-flex items-center gap-0.5">
                Apply here <IconArrowRight className="size-3" aria-hidden="true" />
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
