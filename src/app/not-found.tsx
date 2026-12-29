import Link from "next/link";
import { IconArrowLeft, IconCompass, IconHome, IconSearch } from "@tabler/icons-react";
import { Button } from "@/components/ui/Button";
import { EthiomerebLogo } from "@/components/ui/EthiomerebLogo";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col bg-surface">
      <header className="border-b border-line bg-white">
        <div className="em-page flex h-16 items-center">
          <EthiomerebLogo size="md" />
        </div>
      </header>

      <div className="em-page flex flex-1 items-center justify-center py-16">
        <div className="w-full max-w-lg text-center">
          <p className="em-eyebrow">404 — Page not found</p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            We couldn&apos;t find that page
          </h1>
          <p className="mt-3 text-sm leading-6 text-ink-muted">
            The link may be broken, the product may have been unpublished, or the page may have moved.
            Try browsing the catalog or head back to the home page.
          </p>

          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Button href="/" size="lg">
              <IconHome className="size-4" aria-hidden="true" />
              Back to home
            </Button>
            <Button href="/catalog" variant="outline" size="lg">
              <IconSearch className="size-4" aria-hidden="true" />
              Browse catalog
            </Button>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm">
            <Link href="/help" className="em-link inline-flex items-center gap-1.5">
              <IconCompass className="size-4" aria-hidden="true" />
              Help &amp; FAQ
            </Link>
            <Link href="/contact" className="em-link inline-flex items-center gap-1.5">
              <IconArrowLeft className="size-4" aria-hidden="true" />
              Contact support
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
