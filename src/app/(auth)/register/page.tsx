import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { MARKETPLACE_RULES } from "@/config/marketplace";
import { redirectIfAuthenticated, sanitizeNextPath } from "@/lib/auth/guards";
import { IconShieldCheck } from "@tabler/icons-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Create a free Ethiomereb account to buy or sell Ethiopian digital products and service packs.",
};

interface RegisterPageProps {
  searchParams: Promise<{ next?: string | string[]; type?: string | string[] }>;
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : undefined;
  const next = rawNext ? sanitizeNextPath(rawNext, "") : "";
  const safeNext = next && next !== "/" ? next : undefined;

  const wantsToSell = params.type === "seller" || safeNext === "/become-seller";

  await redirectIfAuthenticated(safeNext);

  return (
    <div className="space-y-6">
      <div className="text-center">
        <p className="em-eyebrow">Join {MARKETPLACE_RULES.brand.name}</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Create your account
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-muted">
          Free to join, whether you are here to buy or to sell.
        </p>
      </div>

      <div className="em-card p-5 sm:p-7">
        <RegisterForm next={safeNext} defaultType={wantsToSell ? "SELLER" : "BUYER"} />
      </div>

      <p className="flex items-center justify-center gap-2 text-xs text-ink-muted">
        <IconShieldCheck className="size-4 text-brand" aria-hidden="true" />
        {MARKETPLACE_RULES.brand.tagline} {MARKETPLACE_RULES.brand.supportLine}
      </p>
    </div>
  );
}
