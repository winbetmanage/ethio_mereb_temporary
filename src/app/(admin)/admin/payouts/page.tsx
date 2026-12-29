import type { Metadata } from "next";
import Link from "next/link";
import {
  IconAlertTriangle,
  IconCalendarStats,
  IconCoin,
  IconInfoCircle,
  IconShieldCheck,
  IconWallet,
} from "@tabler/icons-react";
import { reviewPayoutAction } from "@/actions/admin.actions";
import { DecisionForm, type DecisionOption } from "@/components/shared/DecisionForm";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MARKETPLACE_RULES } from "@/config/marketplace";
import { requireRole } from "@/lib/auth/guards";
import {
  formatDate,
  formatDateTime,
  maskIdentifier,
  PAYOUT_STATUS_META,
} from "@/lib/utils/badges";
import { firstParam, type SearchParamsRecord } from "@/lib/utils/catalog";
import { cn } from "@/lib/utils/cn";
import { formatETB } from "@/lib/utils/money";
import { listAdminPayouts } from "@/server/queries/admin.queries";
import { getPayoutBatchWindow } from "@/server/services/payout.service";
import type { AdminPayoutItem, PayoutStatus } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Payouts",
  description: "Review seller payout requests, approve weekly batches and record transfer references.",
};

const TABS: { value: PayoutStatus | "ALL"; label: string }[] = [
  { value: "ALL", label: "All payouts" },
  { value: "REQUESTED", label: PAYOUT_STATUS_META.REQUESTED.label },
  { value: "APPROVED", label: PAYOUT_STATUS_META.APPROVED.label },
  { value: "PAID", label: PAYOUT_STATUS_META.PAID.label },
  { value: "REJECTED", label: PAYOUT_STATUS_META.REJECTED.label },
];

function optionsForPayout(payout: AdminPayoutItem): DecisionOption[] {
  const options: DecisionOption[] = [];

  if (payout.status === "REQUESTED") {
    options.push({
      value: "APPROVE",
      label: "Approve payout",
      tone: "primary",
      description: `Approve ${formatETB(payout.amount)} for ${payout.storeName}. The amount stays reserved until you mark it paid in the weekly batch.`,
      confirm: {
        title: "Approve this payout request?",
        description: `${formatETB(payout.amount)} to ${payout.storeName} (${payout.method} · ${payout.accountName} · ${maskIdentifier(payout.accountNumber)}) is approved and added to this week's batch. You will still mark it as paid after sending the transfer.`,
        confirmLabel: "Approve payout",
        variant: "primary",
      },
    });
  }

  if (payout.status === "APPROVED") {
    options.push({
      value: "MARK_PAID",
      label: "Mark as paid",
      tone: "primary",
      description:
        "Send the transfer to the seller's account first, then record the transfer or Telebirr reference here. The seller will see it immediately.",
      reference: {
        label: "Transfer / Telebirr reference",
        placeholder: "e.g. TB-2026-000123 or bank transfer reference",
        required: true,
      },
      confirm: {
        title: "Mark this payout as paid?",
        description: `${formatETB(payout.amount)} to ${payout.storeName} will be marked PAID and the seller will be notified with the reference you entered. This cannot be undone.`,
        confirmLabel: "Mark payout as paid",
        variant: "primary",
      },
    });
  }

  if (payout.status === "REQUESTED" || payout.status === "APPROVED") {
    options.push({
      value: "REJECT",
      label: "Reject payout",
      tone: "danger",
      requiresNote: true,
      noteLabel: "Rejection reason",
      notePlaceholder:
        "Explain why the payout is being rejected (e.g. account details are incorrect, KYC is not verified, or the seller asked to cancel). The seller will see this note and the amount returns to their available balance.",
      confirm: {
        title: "Reject this payout request?",
        description:
          "The reserved amount is returned to the seller's available balance and the seller can request a new payout once the issue is fixed. This cannot be undone.",
        confirmLabel: "Reject payout",
        variant: "danger",
      },
    });
  }

  return options;
}

interface AdminPayoutsPageProps {
  searchParams: Promise<SearchParamsRecord>;
}

export default async function AdminPayoutsPage({ searchParams }: AdminPayoutsPageProps) {
  await requireRole("ADMIN", "/admin/payouts");
  const raw = await searchParams;
  const statusRaw = firstParam(raw.status);
  const status: PayoutStatus | "ALL" =
    statusRaw && statusRaw !== "ALL" && statusRaw in PAYOUT_STATUS_META
      ? (statusRaw as PayoutStatus)
      : "ALL";

  const [payouts, batch] = await Promise.all([
    listAdminPayouts({ status: status === "ALL" ? undefined : status }),
    Promise.resolve(getPayoutBatchWindow()),
  ]);

  const activeTab = TABS.find((tab) => tab.value === status) ?? TABS[0];
  const kycThreshold = MARKETPLACE_RULES.kyc.payoutCountThreshold;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="em-eyebrow">Weekly batches</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Seller payouts
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">
            Review payout requests against seller balances and KYC status, approve them into the
            weekly batch, then send the transfer and record its reference.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-line bg-white px-3.5 py-2 text-xs shadow-card">
          <IconCalendarStats className="size-4 text-brand" aria-hidden="true" />
          <span>
            <span className="font-semibold text-ink">Current batch:</span>{" "}
            {formatDate(batch.periodStart)} → {formatDate(batch.periodEnd)}
          </span>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-brand/20 bg-brand-light/50 px-4 py-3.5 text-xs leading-5 text-brand-dark">
        <IconInfoCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          <strong className="font-semibold">KYC gate:</strong> sellers need a verified KYC before
          their {kycThreshold}rd payout (or once lifetime sales reach ETB{" "}
          {MARKETPLACE_RULES.kyc.lifetimeSalesThresholdEtb.toLocaleString("en-US")}). Minimum payout
          is ETB {MARKETPLACE_RULES.payouts.minAmountEtb.toLocaleString("en-US")}; payouts are
          processed weekly and every action is logged.
        </p>
      </div>

      {/* Status tabs */}
      <nav aria-label="Filter payouts by status" className="scrollbar-none -mx-1 overflow-x-auto">
        <ul className="flex min-w-max items-center gap-1.5 px-1">
          {TABS.map((tab) => {
            const active = tab.value === status;
            return (
              <li key={tab.value}>
                <Link
                  href={tab.value === "ALL" ? "/admin/payouts" : `/admin/payouts?status=${tab.value}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "focus-ring inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
                    active
                      ? "border-brand bg-brand text-white shadow-sm"
                      : "border-line bg-white text-ink-muted hover:border-brand/40 hover:text-brand-dark",
                  )}
                >
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {payouts.length === 0 ? (
        <EmptyState
          icon={IconWallet}
          title={
            status === "ALL"
              ? "No payout requests yet"
              : `No payouts are “${activeTab.label}”`
          }
          description={
            status === "ALL"
              ? "When sellers request payouts from their available balance, they will appear here for review and weekly processing."
              : "Try another tab to see other payouts."
          }
          action={
            status === "ALL" ? (
              <Button href="/admin/orders" variant="outline">
                Review orders &amp; escrow
              </Button>
            ) : (
              <Button href="/admin/payouts" variant="outline">
                View all payouts
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          <p className="text-xs font-medium text-ink-muted">
            {payouts.length} payout{payouts.length === 1 ? "" : "s"} · {activeTab.label.toLowerCase()}
          </p>

          {payouts.map((payout) => {
            const options = optionsForPayout(payout);
            const kycNeeded = payout.payoutSequence >= kycThreshold && payout.kycStatus !== "VERIFIED";
            const actionable = options.length > 0;

            return (
              <article key={payout.id} className="em-card overflow-hidden">
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-surface-muted/40 px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-brand-dark">
                        {payout.payoutNumber}
                      </span>
                      <StatusBadge kind="payout" status={payout.status} />
                      <Badge tone={payout.payoutSequence >= kycThreshold ? "gold" : "neutral"}>
                        Payout #{payout.payoutSequence}
                      </Badge>
                      {payout.kycStatus === "VERIFIED" ? (
                        <Badge tone="brand">
                          <IconShieldCheck className="size-3" aria-hidden="true" />
                          KYC verified
                        </Badge>
                      ) : (
                        <StatusBadge kind="kyc" status={payout.kycStatus} />
                      )}
                    </div>
                    <p className="mt-2 text-base font-bold text-ink">
                      {payout.storeName}{" "}
                      <span className="text-sm font-normal text-ink-muted">
                        · {payout.sellerName} ·{" "}
                        <a href={`mailto:${payout.sellerEmail}`} className="em-link">
                          {payout.sellerEmail}
                        </a>
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Requested {formatDateTime(payout.requestedAt)}
                      {payout.reviewedAt ? ` · Reviewed ${formatDateTime(payout.reviewedAt)}` : ""}
                      {payout.paidAt ? ` · Paid ${formatDateTime(payout.paidAt)}` : ""}
                      {" · "}Lifetime sales {formatETB(payout.lifetimeSales)}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                      Amount
                    </p>
                    <p className="text-2xl font-extrabold tabular-nums tracking-tight text-ink">
                      {formatETB(payout.amount)}
                    </p>
                  </div>
                </div>

                <div className="grid gap-5 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_340px]">
                  {/* Details */}
                  <div className="space-y-3 text-sm">
                    <dl className="grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                          Method
                        </dt>
                        <dd className="mt-0.5 font-semibold text-ink">
                          {payout.method}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                          Account name
                        </dt>
                        <dd className="mt-0.5 font-semibold text-ink">{payout.accountName}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                          Account number
                        </dt>
                        <dd className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-xs text-ink">
                          {payout.accountNumber}
                        </dd>
                      </div>
                    </dl>

                    {payout.sellerNote ? (
                      <p className="rounded-lg bg-surface-muted/70 px-3 py-2 text-xs leading-5 text-ink-muted">
                        <span className="font-semibold text-ink">Seller note: </span>
                        {payout.sellerNote}
                      </p>
                    ) : null}
                    {payout.payoutReference ? (
                      <p className="rounded-lg bg-brand-light/60 px-3 py-2 text-xs leading-5 text-brand-dark">
                        <span className="font-semibold">Transfer reference: </span>
                        <span className="break-all font-mono">{payout.payoutReference}</span>
                      </p>
                    ) : null}
                    {payout.adminNote ? (
                      <p className="rounded-lg bg-surface-muted/70 px-3 py-2 text-xs leading-5 text-ink-muted">
                        <span className="font-semibold text-ink">Internal note: </span>
                        {payout.adminNote}
                      </p>
                    ) : null}
                    {payout.rejectionReason ? (
                      <p className="rounded-lg bg-danger-soft px-3 py-2 text-xs leading-5 text-danger">
                        <span className="font-semibold">Rejection reason: </span>
                        {payout.rejectionReason}
                      </p>
                    ) : null}
                    {!actionable && payout.status === "PAID" ? (
                      <p className="flex items-center gap-1.5 text-xs text-brand-dark">
                        <IconCoin className="size-3.5" aria-hidden="true" />
                        Paid to the seller — no further action needed.
                      </p>
                    ) : null}
                  </div>

                  {/* Decision */}
                  <div className="lg:border-l lg:border-line lg:pl-5">
                    {actionable ? (
                      <div className="space-y-3">
                        {kycNeeded ? (
                          <div className="flex items-start gap-2 rounded-xl border border-accent/40 bg-accent-soft px-3 py-2.5 text-xs leading-5 text-accent-dark">
                            <IconAlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                            <p>
                              <strong className="font-semibold">KYC verification required.</strong>{" "}
                              This is payout #{payout.payoutSequence} (threshold #{kycThreshold}) and
                              the seller&apos;s KYC is not verified. Reject or wait until KYC is
                              verified before approving.
                            </p>
                          </div>
                        ) : null}
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                          Decision
                        </p>
                        <DecisionForm
                          action={reviewPayoutAction}
                          hiddenFields={{ payoutId: payout.id }}
                          notesField="rejectionReason"
                          options={options}
                          submitLabel="Submit decision"
                          compact
                        />
                        {kycNeeded ? (
                          <Link
                            href="/admin/sellers?tab=kyc"
                            className="em-link inline-flex items-center gap-1 text-xs"
                          >
                            Review KYC submissions
                          </Link>
                        ) : null}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-line bg-surface-muted/50 px-3.5 py-3 text-xs leading-5 text-ink-muted">
                        <p className="font-semibold text-ink">No action available</p>
                        <p className="mt-0.5">
                          This payout is {PAYOUT_STATUS_META[payout.status].label.toLowerCase()}. Only
                          requested or approved payouts can be processed.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
