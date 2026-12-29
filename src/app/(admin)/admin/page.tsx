import type { Metadata } from "next";
import Link from "next/link";
import {
  IconArrowRight,
  IconBuildingBank,
  IconClock,
  IconCoin,
  IconFileText,
  IconFlag,
  IconGavel,
  IconPackages,
  IconReceipt,
  IconRefresh,
  IconShieldCheck,
  IconSnowflake,
  IconTrendingUp,
  IconUsers,
  IconWallet,
} from "@tabler/icons-react";
import { runAutoReleasesAction } from "@/actions/admin.actions";
import { SalesChart } from "@/components/dashboard/SalesChart";
import { DecisionForm } from "@/components/shared/DecisionForm";
import { Button } from "@/components/ui/Button";
import { requireRole } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/utils/badges";
import { formatETB } from "@/lib/utils/money";
import { getAdminOverview, getAnalytics } from "@/server/queries/admin.queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Overview",
  description: "Ethiomereb admin overview: payment verification, moderation, escrow, refunds and payouts.",
};

export default async function AdminOverviewPage() {
  await requireRole("ADMIN");
  const [{ metrics, recentAuditLogs }, { monthly }] = await Promise.all([getAdminOverview(), getAnalytics()]);

  const valueCards = [
    {
      label: "Sales released",
      value: formatETB(metrics.gmvReleased),
      hint: "Completed orders, released from escrow",
      icon: IconTrendingUp,
      tone: "bg-forest text-white",
    },
    {
      label: "Commission earned",
      value: formatETB(metrics.commissionEarned),
      hint: `Platform fees on released orders`,
      icon: IconCoin,
      tone: "bg-sun text-forest",
    },
    {
      label: "Escrow held",
      value: formatETB(metrics.escrowHeld),
      hint: `${metrics.escrowHeldCount} active escrow${metrics.escrowHeldCount === 1 ? "" : "s"}`,
      icon: IconBuildingBank,
      tone: "bg-brand-dark text-white",
    },
    {
      label: "Escrow frozen",
      value: formatETB(metrics.escrowFrozen),
      hint: "Held while refund requests are decided",
      icon: IconSnowflake,
      tone: "bg-danger-soft text-forest",
    },
  ];

  const queues = [
    {
      label: "Payments to verify",
      tone: "bg-brand-light text-brand-dark",
      description: "Match manual payment references and receipts.",
      count: metrics.pendingPayments,
      href: "/admin/payments",
      icon: IconReceipt,
    },
    {
      label: "Products to review",
      tone: "bg-sky-100 text-sky-800",
      description: "Approve, request changes or reject listings.",
      count: metrics.pendingProducts,
      href: "/admin/products",
      icon: IconPackages,
    },
    {
      label: "Seller applications",
      tone: "bg-gold-soft text-gold-deep",
      description: "New stores waiting to be approved.",
      count: metrics.pendingSellerApplications,
      href: "/admin/sellers",
      icon: IconShieldCheck,
    },
    {
      label: "KYC submissions",
      tone: "bg-violet-100 text-violet-800",
      description: "Identity documents awaiting verification.",
      count: metrics.pendingKyc,
      href: "/admin/sellers?tab=kyc",
      icon: IconUsers,
    },
    {
      label: "Refund requests",
      tone: "bg-danger-soft text-danger",
      description: "Escrow frozen until resolved.",
      count: metrics.openDisputes,
      href: "/admin/disputes",
      icon: IconGavel,
    },
    {
      label: "Open reports",
      tone: "bg-orange-100 text-orange-800",
      description: "Buyer reports on listings and users.",
      count: metrics.openReports,
      href: "/admin/reports",
      icon: IconFlag,
    },
    {
      label: "Payouts in flight",
      tone: "bg-emerald-100 text-emerald-800",
      description: `${formatETB(metrics.pendingPayoutTotal)} requested or approved, awaiting payment.`,
      count: metrics.pendingPayouts,
      href: "/admin/payouts",
      icon: IconWallet,
    },
    {
      label: "Escrow due for auto-release",
      tone: "bg-slate-200 text-slate-700",
      description: "Delivered orders whose escrow time ended with no refund request.",
      count: metrics.eligibleReleases,
      href: "/admin/orders?status=DELIVERED",
      icon: IconClock,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            What needs you today
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {metrics.totalUsers.toLocaleString("en-US")} user{metrics.totalUsers === 1 ? "" : "s"} and{" "}
            {metrics.totalOrders.toLocaleString("en-US")} order{metrics.totalOrders === 1 ? "" : "s"} so far.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button href="/admin/analytics" variant="outline" size="sm">
            View analytics
          </Button>
          <Button href="/admin/payments" size="sm">
            Review payments
            <IconArrowRight className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Value cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {valueCards.map((card) => (
          <div key={card.label} className={`rounded-2xl p-5 ${card.tone}`}>
            <div className="flex items-center justify-between gap-3">
              <p className="text-[15px] font-semibold">{card.label}</p>
              <card.icon className="size-6 shrink-0" stroke={1.75} aria-hidden="true" />
            </div>
            <p className="mt-4 text-2xl font-extrabold tabular-nums tracking-tight">{card.value}</p>
            <p className="mt-1 text-sm leading-5">{card.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          {/* Sales */}
          <section className="em-card p-5">
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-bold text-ink">Released sales, last 6 months (ETB)</h2>
              <Link href="/admin/analytics" className="em-link text-sm">
                See all figures
              </Link>
            </div>
            <SalesChart months={monthly} />
          </section>

          {/* Queues */}
          <section>
            <h2 className="text-lg font-bold text-ink">Work queues</h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {queues.map((queue) => (
                <li key={queue.label}>
                  <Link
                    href={queue.href}
                    className="focus-ring em-card flex h-full items-start gap-3.5 p-4 transition-colors hover:border-brand-dark"
                  >
                    <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${queue.tone}`}>
                      <queue.icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-ink">{queue.label}</span>
                      <span className="mt-0.5 block text-[13px] leading-5 text-ink-muted">{queue.description}</span>
                    </span>
                    <span
                      className={`text-2xl font-extrabold leading-none tabular-nums ${
                        queue.count > 0 ? "text-danger" : "text-ink-muted"
                      }`}
                    >
                      {queue.count}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Side: auto release + audit log */}
        <aside className="space-y-4">
          <section className="em-card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                <IconRefresh className="size-4 text-brand" aria-hidden="true" />
                Auto-release escrow
              </h2>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  metrics.eligibleReleases > 0
                    ? "border-accent/30 bg-accent-soft text-accent-dark"
                    : "border-line bg-surface-muted text-ink-muted"
                }`}
              >
                {metrics.eligibleReleases} eligible
              </span>
            </div>
            <div className="space-y-3 px-5 py-4">
              <p className="text-xs leading-5 text-ink-muted">
                An order is ready when its escrow time has ended and the buyer neither confirmed nor
                asked for a refund. This also happens by itself while a dashboard is open.
              </p>
              <DecisionForm
                action={runAutoReleasesAction}
                submitLabel="Run auto-releases"
                options={[
                  {
                    value: "run",
                    label: "Run auto-releases",
                    tone: "primary",
                    description:
                      metrics.eligibleReleases > 0
                        ? `${metrics.eligibleReleases} escrow${metrics.eligibleReleases === 1 ? "" : "s"} will be released to sellers now.`
                        : "No escrow is due right now — running is safe and changes nothing.",
                    confirm: {
                      title: "Process due escrow releases?",
                      description:
                        "Every delivered order past the escrow time with no refund request will have its escrow released to the seller's available balance. This cannot be undone.",
                      confirmLabel: "Release due escrow",
                      variant: "primary",
                    },
                  },
                ]}
                compact
              />
            </div>
          </section>

          <section className="em-card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                <IconFileText className="size-4 text-brand" aria-hidden="true" />
                Recent activity
              </h2>
              <Link href="/admin/audit-logs" className="em-link text-xs">
                All logs
              </Link>
            </div>
            {recentAuditLogs.length === 0 ? (
              <p className="px-5 py-5 text-xs text-ink-muted">No audit log entries yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {recentAuditLogs.map((log) => (
                  <li key={log.id} className="px-5 py-3">
                    <p className="text-xs font-semibold leading-5 text-ink">{log.summary}</p>
                    <p className="mt-0.5 text-[11px] text-ink-faint">
                      {formatDateTime(log.createdAt)}
                      {log.actorName ? ` · ${log.actorName}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
