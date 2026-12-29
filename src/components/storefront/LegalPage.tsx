import Link from "next/link";
import { IconFileText, IconShieldCheck } from "@tabler/icons-react";
import { Badge } from "@/components/ui/Badge";
import { MARKETPLACE_RULES } from "@/config/marketplace";
import { cn } from "@/lib/utils/cn";

const LEGAL_LINKS = [
  { href: "/legal/terms", label: "Terms of Service" },
  { href: "/legal/privacy", label: "Privacy Policy" },
  { href: "/legal/refund", label: "Refund Policy" },
  { href: "/legal/seller-terms", label: "Seller Terms" },
];

export interface LegalPageProps {
  eyebrow?: string;
  title: string;
  description: string;
  /** ISO date string — rendered as a human readable "Last updated" line. */
  lastUpdated?: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Shared shell for policy pages: header, quick legal links and a readable
 * prose column. Content reads all commercial numbers from MARKETPLACE_RULES.
 */
export function LegalPage({
  eyebrow = "Legal",
  title,
  description,
  lastUpdated = "2026-01-01",
  children,
  className,
}: LegalPageProps) {
  const updated = new Date(lastUpdated).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className={cn("em-page py-8 sm:py-12", className)}>
      <div className="grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-12">
        {/* Side navigation */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <nav
            aria-label="Legal documents"
            className="rounded-2xl border border-line bg-white p-4 shadow-card"
          >
            <p className="flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
              <IconFileText className="size-3.5" aria-hidden="true" />
              Policies
            </p>
            <ul className="mt-2 space-y-0.5">
              {LEGAL_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className={cn(
                      "focus-ring block rounded-lg px-2.5 py-2 text-sm font-medium transition",
                      link.href === currentPath(title)
                        ? "bg-brand-light text-brand-dark"
                        : "text-ink-muted hover:bg-surface-muted hover:text-ink",
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-3 border-t border-line pt-3">
              <Link
                href="/help"
                className="focus-ring block rounded-lg px-2.5 py-2 text-sm font-medium text-ink-muted transition hover:bg-surface-muted hover:text-ink"
              >
                Help &amp; FAQ
              </Link>
              <Link
                href="/contact"
                className="focus-ring block rounded-lg px-2.5 py-2 text-sm font-medium text-ink-muted transition hover:bg-surface-muted hover:text-ink"
              >
                Contact support
              </Link>
            </div>
          </nav>

          <div className="mt-4 hidden items-start gap-2 rounded-2xl border border-brand/20 bg-brand-light/50 px-4 py-3.5 text-xs leading-5 text-brand-dark lg:flex">
            <IconShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>
              {MARKETPLACE_RULES.brand.tagline} {MARKETPLACE_RULES.brand.supportLine}
            </p>
          </div>
        </aside>

        {/* Document */}
        <article className="min-w-0">
          <header className="border-b border-line pb-6">
            <Badge tone="brand">{eyebrow}</Badge>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{title}</h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-ink-muted">{description}</p>
            <p className="mt-3 text-xs text-ink-faint">Last updated: {updated}</p>
          </header>

          <div className="em-prose mt-6 max-w-3xl">{children}</div>

          <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-muted/50 px-4 py-3.5 text-xs text-ink-muted">
            <span>
              Questions about this policy? Email{" "}
              <Link href="/contact" className="em-link">
                our support team
              </Link>
              .
            </span>
            <span>
              &copy; {new Date().getFullYear()} {MARKETPLACE_RULES.brand.name}
            </span>
          </footer>
        </article>
      </div>
    </div>
  );
}

function currentPath(title: string): string | null {
  const map: Record<string, string> = {
    "Terms of Service": "/legal/terms",
    "Privacy Policy": "/legal/privacy",
    "Refund Policy": "/legal/refund",
    "Seller Terms": "/legal/seller-terms",
  };
  return map[title] ?? null;
}

export default LegalPage;
