import type { Metadata } from "next";
import Link from "next/link";
import { IconArrowLeft } from "@tabler/icons-react";
import { ChangePasswordForm } from "@/components/account/ChangePasswordForm";
import { EthiomerebLogo } from "@/components/ui/EthiomerebLogo";
import { ROLE_HOME, requireAuth } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Change password",
  robots: { index: false, follow: false },
};

export default async function ChangePasswordPage() {
  const session = await requireAuth("/account/password");

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="border-b border-line bg-white">
        <div className="em-page flex h-16 items-center justify-between gap-3">
          <EthiomerebLogo size="md" />
          <Link
            href={ROLE_HOME[session.role]}
            className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-ink-muted transition hover:text-brand-dark"
          >
            <IconArrowLeft className="size-4" aria-hidden="true" />
            {session.role === "BUYER" ? "My account" : "Dashboard"}
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-lg flex-1 px-4 py-10 sm:py-14">
        <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">Change password</h1>
        <p className="mt-2 break-words text-base text-ink-muted">
          For {session.email}. This signs out any other devices using your account.
        </p>
        <div className="em-card mt-6 p-5 sm:p-7">
          <ChangePasswordForm email={session.email} />
        </div>
      </main>
    </div>
  );
}
