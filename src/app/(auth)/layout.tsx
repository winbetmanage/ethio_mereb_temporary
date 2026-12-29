import Link from "next/link";
import { IconShieldCheck } from "@tabler/icons-react";
import { EthiomerebLogo } from "@/components/ui/EthiomerebLogo";
import { MARKETPLACE_RULES } from "@/config/marketplace";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="border-b border-line bg-white">
        <div className="em-page flex h-16 items-center justify-between gap-4">
          <EthiomerebLogo size="md" />
          <Link
            href="/"
            className="focus-ring rounded-lg text-sm font-medium text-ink-muted transition hover:text-brand-dark"
          >
            Back to storefront
          </Link>
        </div>
      </header>

      <main className="em-page flex flex-1 flex-col items-center justify-center py-10 sm:py-14">
        <div className="w-full max-w-xl">{children}</div>
      </main>

      <footer className="border-t border-line bg-white">
        <div className="em-page flex flex-col items-center justify-between gap-2 py-5 text-xs text-ink-muted sm:flex-row">
          <p className="inline-flex items-center gap-1.5">
            <IconShieldCheck className="size-4 text-brand" aria-hidden="true" />
            {MARKETPLACE_RULES.brand.tagline}
          </p>
          <nav aria-label="Legal" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <Link href="/legal/terms" className="hover:text-brand-dark">
              Terms
            </Link>
            <Link href="/legal/privacy" className="hover:text-brand-dark">
              Privacy
            </Link>
            <Link href="/legal/refund" className="hover:text-brand-dark">
              Refund policy
            </Link>
            <Link href="/help" className="hover:text-brand-dark">
              Help
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
