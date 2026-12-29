import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  IconArrowRight,
  IconCalendarClock,
  IconCash,
  IconClock,
  IconCoin,
  IconHistory,
  IconHourglass,
  IconShieldCheck,
  IconWallet,
} from "@tabler/icons-react";
import { PayoutAccountForm } from "@/components/seller/PayoutAccountForm";
import { PayoutRequestForm } from "@/components/seller/PayoutRequestForm";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { MARKETPLACE_RULES } from "@/config/marketplace";
import { requireSeller } from "@/lib/auth/guards";
import {
  formatDate,
  formatDateTime,
  LEDGER_ENTRY_META,
  maskIdentifier,
} from "@/lib/utils/badges";
import { cn } from "@/lib/utils/cn";
import { formatETB } from "@/lib/utils/money";
import {
  getSellerProfileSummary,
  listSellerLedger,
  listSellerPayouts,
} from "@/server/queries/seller.queries";
import { releaseDueEscrows } from "@/server/services/escrow.service";
import { getSellerBalanceView } from "@/server/services/payout.service";
import { readPayoutTypes } from "@/server/services/settings.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Payouts & earnings",
  description: "Track escrow earnings, available balance, payout requests and your seller ledger.",
};

function isNegativeAmount(amount: string): boolean {
  return amount.trim().startsWith("-");
}

export default async function SellerPayoutsPage() {
  const session = await requireSeller();
  const sellerId = session.sellerId;

  await releaseDueEscrows({ sellerId });
  const [balance, summary, types, payouts, ledger] = await Promise.all([
    getSellerBalanceView(sellerId),
    getSellerProfileSummary(sellerId),
    readPayoutTypes(),
    listSellerPayouts(sellerId),
    listSellerLedger(sellerId, 60),
  ]);
  if (!summary) redirect("/");

  const minPayout = formatETB(balance.minPayout);
  const account =
    summary.payoutMethod && summary.payoutAccountNumber
      ? { type: summary.payoutMethod, number: summary.payoutAccountNumber, name: summary.payoutAccountName ?? "" }
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="em-eyebrow">Earnings</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Payouts &amp; earnings
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">
            Money freed from escrow comes here. You can withdraw it from {minPayout}, one request at a time.
          </p>
        </div>
        <Button href="/seller-dashboard/escrow" variant="outline">
          <IconHourglass className="size-4" aria-hidden="true" />
          See escrow
        </Button>
      </div>

      {/* Balance cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="em-card p-4">
          <span className="flex size-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
            <IconClock className="size-4" aria-hidden="true" />
          </span>
          <p className="mt-3 text-xl font-extrabold tabular-nums leading-tight tracking-tight text-ink">
            {formatETB(balance.escrowPending)}
          </p>
          <p className="mt-0.5 text-xs font-semibold text-ink">Pending in escrow</p>
          <p className="mt-1 text-[11px] leading-4 text-ink-muted">
            Freed when the buyer confirms or the escrow time ends.
          </p>
        </div>
        <div className="em-card border-brand/30 p-4">
          <span className="flex size-9 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
            <IconWallet className="size-4" aria-hidden="true" />
          </span>
          <p className="mt-3 text-xl font-extrabold tabular-nums leading-tight tracking-tight text-brand-dark">
            {formatETB(balance.available)}
          </p>
          <p className="mt-0.5 text-xs font-semibold text-ink">Available to withdraw</p>
          <p className="mt-1 text-[11px] leading-4 text-ink-muted">
            {balance.pendingPayoutTotal !== "0.00"
              ? `${formatETB(balance.pendingPayoutTotal)} reserved in payout requests.`
              : `Withdraw any amount from ${minPayout}.`}
          </p>
        </div>
        <div className="em-card p-4">
          <span className="flex size-9 items-center justify-center rounded-xl bg-gold-soft text-gold-deep">
            <IconCoin className="size-4" aria-hidden="true" />
          </span>
          <p className="mt-3 text-xl font-extrabold tabular-nums leading-tight tracking-tight text-ink">
            {formatETB(balance.lifetimeSales)}
          </p>
          <p className="mt-0.5 text-xs font-semibold text-ink">Lifetime sales</p>
          <p className="mt-1 text-[11px] leading-4 text-ink-muted">
            From {balance.completedSalesCount} completed order
            {balance.completedSalesCount === 1 ? "" : "s"}.
          </p>
        </div>
        <div className="em-card p-4">
          <span className="flex size-9 items-center justify-center rounded-xl bg-surface-muted text-ink-muted">
            <IconCash className="size-4" aria-hidden="true" />
          </span>
          <p className="mt-3 text-xl font-extrabold tabular-nums leading-tight tracking-tight text-ink">
            {formatETB(balance.totalPaidOut)}
          </p>
          <p className="mt-0.5 text-xs font-semibold text-ink">Total paid out</p>
          <p className="mt-1 text-[11px] leading-4 text-ink-muted">
            Across {balance.payoutCount} payout{balance.payoutCount === 1 ? "" : "s"}.
          </p>
        </div>
      </div>

      {/* KYC notice */}
      {balance.kycRequired ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-accent/30 bg-accent-soft px-4 py-3.5 text-sm text-accent-dark sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <IconShieldCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-bold">Verify your identity to unlock payouts</p>
              <p className="mt-0.5 text-xs leading-5">
                {balance.kycReason ??
                  `KYC is required at ETB ${MARKETPLACE_RULES.kyc.lifetimeSalesThresholdEtb.toLocaleString(
                    "en-US",
                  )} lifetime sales or from your ${MARKETPLACE_RULES.kyc.payoutCountThreshold}rd payout.`}
              </p>
            </div>
          </div>
          <Button href="/seller-dashboard/verification" size="sm" variant="accent">
            Submit KYC
            <IconArrowRight className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        {/* Left: request form + payout details */}
        <div className="space-y-4">
          <PayoutAccountForm account={account} types={types} />
          <PayoutRequestForm
            balance={balance}
            accountText={account && types.includes(account.type) ? `${account.type} ${account.number}` : null}
          />

          <section className="rounded-2xl border border-line bg-white p-4 text-xs leading-5 text-ink-muted shadow-card">
            <p className="flex items-center gap-1.5 font-semibold text-ink">
              <IconCalendarClock className="size-4 text-brand" aria-hidden="true" />
              How payout timing works
            </p>
            <ol className="mt-2 list-decimal space-y-1 pl-4">
              <li>Buyer pays — funds are held in escrow.</li>
              <li>You deliver — the buyer confirms, or the escrow time ends.</li>
              <li>Earnings move to your available balance (less commission).</li>
              <li>Request a payout above {minPayout} — paid in the next weekly batch.</li>
            </ol>
          </section>
        </div>

        {/* Right: payout history */}
        <section className="em-card overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
              <IconHistory className="size-4 text-brand" aria-hidden="true" />
              Payout requests
            </h2>
            <span className="text-xs text-ink-muted">
              {payouts.length} request{payouts.length === 1 ? "" : "s"}
            </span>
          </div>

          {payouts.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={IconCash}
                title="No payout requests yet"
                description={`Once your available balance reaches ${minPayout}, request your first payout. It will appear here with its status.`}
                compact
              />
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {payouts.map((payout) => (
                <li key={payout.id} className="space-y-2.5 px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-brand-dark">
                          {payout.payoutNumber}
                        </span>
                        <StatusBadge kind="payout" status={payout.status} />
                      </p>
                      <p className="mt-1 text-lg font-extrabold tabular-nums tracking-tight text-ink">
                        {formatETB(payout.amount)}
                      </p>
                    </div>
                    <div className="text-left text-[11px] leading-5 text-ink-faint sm:text-right">
                      <p>Requested {formatDateTime(payout.requestedAt)}</p>
                      {payout.reviewedAt ? <p>Reviewed {formatDateTime(payout.reviewedAt)}</p> : null}
                      {payout.paidAt ? (
                        <p className="font-medium text-brand-dark">Paid {formatDate(payout.paidAt)}</p>
                      ) : null}
                    </div>
                  </div>

                  <p className="text-xs text-ink-muted">
                    {payout.method} · {payout.accountName} ·{" "}
                    <span className="font-mono">{maskIdentifier(payout.accountNumber)}</span>
                  </p>

                  {payout.payoutReference ? (
                    <p className="text-xs text-ink-muted">
                      Transfer reference:{" "}
                      <span className="break-all font-mono text-[11px] text-ink">
                        {payout.payoutReference}
                      </span>
                    </p>
                  ) : null}
                  {payout.sellerNote ? (
                    <p className="rounded-lg bg-surface-muted/70 px-2.5 py-2 text-xs leading-5 text-ink-muted">
                      <span className="font-semibold text-ink">Your note: </span>
                      {payout.sellerNote}
                    </p>
                  ) : null}
                  {payout.rejectionReason ? (
                    <p className="rounded-lg bg-danger-soft px-2.5 py-2 text-xs leading-5 text-danger">
                      <span className="font-semibold">Rejected: </span>
                      {payout.rejectionReason}
                      <span className="mt-0.5 block text-[11px]">
                        The amount was returned to your available balance.
                      </span>
                    </p>
                  ) : null}
                  {payout.adminNote ? (
                    <p className="rounded-lg bg-surface-muted/70 px-2.5 py-2 text-xs leading-5 text-ink-muted">
                      <span className="font-semibold text-ink">Note from Ethiomereb: </span>
                      {payout.adminNote}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Ledger */}
      <section className="em-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-sm font-bold text-ink">Earnings ledger</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Every escrow hold, release, refund and payout on your account — newest first.
            </p>
          </div>
          <span className="text-xs text-ink-muted">Last {ledger.length} entries</span>
        </div>

        {ledger.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={IconWallet}
              title="No ledger entries yet"
              description="When a buyer's payment is confirmed, the escrow hold and later release will be recorded here."
              compact
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-muted/50 text-[11px] uppercase tracking-wide text-ink-faint">
                  <th scope="col" className="px-5 py-2.5 font-semibold">Entry</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-semibold">Amount</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-semibold">Escrow pending</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-semibold">Available</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-semibold">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {ledger.map((entry) => {
                  const meta = LEDGER_ENTRY_META[entry.type];
                  const negative = isNegativeAmount(entry.amount);
                  return (
                    <tr key={entry.id} className="align-top">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-ink">{meta?.label ?? entry.type}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-ink-faint">
                          {entry.orderNumber ? <span>Order {entry.orderNumber}</span> : null}
                          {entry.payoutNumber ? <span>Payout {entry.payoutNumber}</span> : null}
                          {entry.note ? <span>{entry.note}</span> : null}
                        </p>
                      </td>
                      <td
                        className={cn(
                          "whitespace-nowrap px-5 py-3.5 text-right font-semibold tabular-nums",
                          negative ? "text-danger" : "text-brand-dark",
                        )}
                      >
                        {negative ? "" : "+"}
                        {formatETB(entry.amount)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right tabular-nums text-ink-muted">
                        {formatETB(entry.pendingAfter)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right tabular-nums text-ink-muted">
                        {formatETB(entry.availableAfter)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right text-xs text-ink-muted">
                        {formatDateTime(entry.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
