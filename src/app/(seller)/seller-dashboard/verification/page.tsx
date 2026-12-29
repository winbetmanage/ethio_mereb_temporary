import type { Metadata } from "next";
import Link from "next/link";
import { IconFileText, IconHistory, IconLock, IconShieldCheck, IconWallet } from "@tabler/icons-react";
import { KycForm } from "@/components/seller/KycForm";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { MARKETPLACE_RULES } from "@/config/marketplace";
import { requireSeller } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/utils/badges";
import { formatETB } from "@/lib/utils/money";
import { getSellerKycState } from "@/server/queries/seller.queries";
import { KYC_ID_TYPES } from "@/server/services/payout.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verification",
  description: "Submit or track your seller identity (KYC) verification on Ethiomereb.",
};

function idTypeLabel(value: string): string {
  return KYC_ID_TYPES.find((type) => type.value === value)?.label ?? value;
}

export default async function SellerVerificationPage() {
  const session = await requireSeller();
  const kyc = await getSellerKycState(session.sellerId);

  const salesThreshold = MARKETPLACE_RULES.kyc.lifetimeSalesThresholdEtb;
  const payoutThreshold = MARKETPLACE_RULES.kyc.payoutCountThreshold;
  const nonRejected = kyc.balance.nonRejectedPayoutCount;
  const salesProgress = Math.min(100, Math.round((Number(kyc.balance.lifetimeSales) / salesThreshold) * 100));

  return (
    <div className="space-y-6">
      <div>
        <p className="em-eyebrow">Trust &amp; compliance</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Identity verification (KYC)
        </h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">
          Ethiomereb verifies sellers before larger payouts leave the platform. KYC is required once
          your lifetime sales reach {formatETB(salesThreshold)} or before your {payoutThreshold}rd
          payout request — whichever comes first. Your documents are private and only visible to
          the review team.
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Form */}
        <section className="em-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-base font-bold text-ink">Verification details</h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Use the legal name and ID exactly as they appear on your document.
              </p>
            </div>
            <StatusBadge kind="kyc" status={kyc.kycStatus} />
          </div>
          <div className="p-5 sm:p-6">
            {session.sellerStatus === "APPROVED" ? (
              <KycForm kycStatus={kyc.kycStatus} idTypes={KYC_ID_TYPES} />
            ) : (
              <EmptyState
                icon={IconLock}
                title="Opens after approval"
                description="You can verify your identity once an admin approves your store."
                compact
              />
            )}
          </div>
        </section>

        {/* Side column */}
        <aside className="space-y-4">
          {/* Why KYC */}
          <section className="em-card overflow-hidden">
            <div className="flex items-center gap-2 border-b border-line px-5 py-4">
              <IconShieldCheck className="size-4 text-brand" aria-hidden="true" />
              <h2 className="text-sm font-bold text-ink">Why KYC is required</h2>
            </div>
            <div className="space-y-4 px-5 py-4 text-xs leading-5 text-ink-muted">
              <p>
                KYC protects buyers, sellers and the platform from fraud and money laundering as
                payouts grow. Once verified, your public store shows a{" "}
                <span className="font-semibold text-brand-dark">Verified seller</span> badge.
              </p>

              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                  <span>Lifetime sales</span>
                  <span className="tabular-nums text-ink">
                    {formatETB(kyc.balance.lifetimeSales)} / {formatETB(salesThreshold)}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full bg-brand transition-all"
                    style={{ width: `${salesProgress}%` }}
                  />
                </div>
                <p className="mt-1.5">
                  Triggered when released sales reach {formatETB(salesThreshold)}.
                </p>
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-line bg-surface-muted/60 px-3 py-2.5">
                <IconWallet className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-ink">
                    Payout requests: {nonRejected} of {payoutThreshold}
                  </p>
                  <p className="mt-0.5">
                    Your {payoutThreshold}rd payout request (and any after) requires verified KYC.
                    The first {payoutThreshold - 1} can be requested without it unless the sales
                    threshold is crossed first.
                  </p>
                </div>
              </div>

              {kyc.balance.kycRequired ? (
                <p className="rounded-xl border border-accent/30 bg-accent-soft px-3 py-2.5 text-accent-dark">
                  <span className="font-semibold">Action needed: </span>
                  {kyc.balance.kycReason ?? "Submit your KYC documents to continue receiving payouts."}
                </p>
              ) : (
                <p className="rounded-xl border border-brand/20 bg-brand-light/50 px-3 py-2.5 text-brand-dark">
                  You don&apos;t need KYC yet — but you can submit early to avoid delays later.
                </p>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-white p-4 text-xs leading-5 text-ink-muted shadow-card">
            <p className="font-semibold text-ink">What you&apos;ll need</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>A valid Ethiopian National ID (Fayda), passport, driver&apos;s licence or Kebele ID.</li>
              <li>A clear photo or PDF scan of the document (max 10 MB).</li>
              <li>Optional: a business licence if you sell as a registered business.</li>
            </ul>
            <p className="mt-2">
              Questions about verification?{" "}
              <Link href="/contact" className="em-link">
                Contact support
              </Link>
              .
            </p>
          </section>
        </aside>
      </div>

      {/* Submission history */}
      <section className="em-card overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
            <IconHistory className="size-4 text-brand" aria-hidden="true" />
            Submission history
          </h2>
          <span className="text-xs text-ink-muted">
            {kyc.submissions.length} submission{kyc.submissions.length === 1 ? "" : "s"}
          </span>
        </div>

        {kyc.submissions.length === 0 ? (
          <p className="px-5 py-6 text-sm text-ink-muted">
            You haven&apos;t submitted any KYC documents yet. Use the form above when you&apos;re
            ready.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {kyc.submissions.map((submission) => (
              <li key={submission.id} className="space-y-3 px-5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink">{submission.legalName}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {idTypeLabel(submission.idType)} ·{" "}
                      <span className="font-mono text-[11px]">{submission.idNumber}</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-faint">
                      Submitted {formatDateTime(submission.submittedAt)}
                      {submission.reviewedAt
                        ? ` · Reviewed ${formatDateTime(submission.reviewedAt)}`
                        : ""}
                    </p>
                  </div>
                  <StatusBadge kind="kyc" status={submission.status} />
                </div>

                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/api/downloads/${submission.documentFileId}?inline=1`}
                    target="_blank"
                    rel="noreferrer"
                    className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand/40 hover:text-brand-dark"
                  >
                    <IconFileText className="size-3.5" aria-hidden="true" />
                    {submission.documentFileName}
                  </a>
                  {submission.businessLicenseFileId ? (
                    <a
                      href={`/api/downloads/${submission.businessLicenseFileId}?inline=1`}
                      target="_blank"
                      rel="noreferrer"
                      className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand/40 hover:text-brand-dark"
                    >
                      <IconFileText className="size-3.5" aria-hidden="true" />
                      {submission.businessLicenseFileName ?? "Business licence"}
                    </a>
                  ) : null}
                </div>

                {submission.reviewNotes ? (
                  <p
                    className={
                      submission.status === "REJECTED"
                        ? "rounded-lg bg-danger-soft px-3 py-2 text-xs leading-5 text-danger"
                        : "rounded-lg bg-surface-muted/70 px-3 py-2 text-xs leading-5 text-ink-muted"
                    }
                  >
                    <span className="font-semibold">Reviewer notes: </span>
                    <span className="whitespace-pre-line">{submission.reviewNotes}</span>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
