import type { Metadata } from "next";
import Link from "next/link";
import {
  IconArrowRight,
  IconBuildingBank,
  IconBuildingStore,
  IconChartBar,
  IconCoin,
  IconPackage,
  IconPercentage,
  IconReceipt,
  IconRotate2,
  IconTrendingUp,
  IconWallet,
} from "@tabler/icons-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { requireRole } from "@/lib/auth/guards";
import { formatETB } from "@/lib/utils/money";
import { getAnalytics } from "@/server/queries/admin.queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Analytics",
  description: "Ethiomereb platform analytics: GMV, commission, escrow, categories and top sellers.",
};

export default async function AdminAnalyticsPage() {
  await requireRole("ADMIN", "/admin/analytics");
  const analytics = await getAnalytics();
  const { totals, monthly, statusBreakdown, categoryBreakdown, topSellers } = analytics;

  const cards = [
    {
      label: "GMV released",
      value: formatETB(totals.gmvReleased),
      hint: `${totals.releasedOrders} completed order${totals.releasedOrders === 1 ? "" : "s"}`,
      icon: IconTrendingUp,
      tone: "bg-brand-light text-brand-dark",
    },
    {
      label: "Commission earned",
      value: formatETB(totals.commission),
      hint: "Platform fees on released orders",
      icon: IconPercentage,
      tone: "bg-gold-soft text-gold-deep",
    },
    {
      label: "Seller net earnings",
      value: formatETB(totals.sellerNet),
      hint: "Released to sellers before payouts",
      icon: IconCoin,
      tone: "bg-sky-50 text-sky-700",
    },
    {
      label: "Average order value",
      value: formatETB(totals.averageOrderValue),
      hint: "Across completed orders",
      icon: IconReceipt,
      tone: "bg-surface-muted text-ink-muted",
    },
    {
      label: "Escrow held now",
      value: formatETB(totals.escrowHeld),
      hint: "Funded orders awaiting delivery or confirmation",
      icon: IconBuildingBank,
      tone: "bg-sky-50 text-sky-700",
    },
    {
      label: "Refunded",
      value: formatETB(totals.refundedTotal),
      hint: "Escrow returned to buyers",
      icon: IconRotate2,
      tone: "bg-danger-soft text-danger",
    },
    {
      label: "Paid out to sellers",
      value: formatETB(totals.paidOut),
      hint: "Payouts marked paid",
      icon: IconWallet,
      tone: "bg-brand-light text-brand-dark",
    },
    {
      label: "Released orders",
      value: totals.releasedOrders.toLocaleString("en-US"),
      hint: "Buyer confirmed or auto-released",
      icon: IconPackage,
      tone: "bg-surface-muted text-ink-muted",
    },
  ];

  const maxMonthlyGmv = Math.max(...monthly.map((month) => Number(month.gmv)), 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="em-eyebrow">Insights</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Analytics
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">
            Platform performance based on released (completed) orders, live escrow and seller
            payouts. Figures update in real time from the database.
          </p>
        </div>
        <Button href="/admin/orders" variant="outline" size="sm">
          Orders &amp; escrow
        </Button>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="em-card p-4">
            <span className={`flex size-9 items-center justify-center rounded-xl ${card.tone}`}>
              <card.icon className="size-4" aria-hidden="true" />
            </span>
            <p className="mt-3 text-xl font-extrabold tabular-nums leading-tight tracking-tight text-ink">
              {card.value}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-ink">{card.label}</p>
            <p className="mt-1 text-[11px] leading-4 text-ink-muted">{card.hint}</p>
          </div>
        ))}
      </div>

      {/* Monthly released sales */}
      <section className="em-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-ink">
              <IconChartBar className="size-4 text-brand" aria-hidden="true" />
              Released sales — last 6 months
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              GMV and commission from completed orders, grouped by the month they were released.
            </p>
          </div>
          <span className="text-[11px] text-ink-faint">Bars scaled to highest month</span>
        </div>
        <div className="space-y-3 px-5 py-4">
          {monthly.map((month) => {
            const gmvNumber = Number(month.gmv);
            const widthPercent =
              gmvNumber > 0 ? Math.max(3, Math.min(100, Math.round((gmvNumber / maxMonthlyGmv) * 100))) : 0;
            return (
              <div key={month.month} className="grid items-center gap-2 sm:grid-cols-[110px_minmax(0,1fr)_180px]">
                <p className="text-xs font-semibold text-ink">{month.month}</p>
                <div className="relative h-7 overflow-hidden rounded-lg bg-surface-muted">
                  <div
                    className="h-full rounded-lg bg-gradient-to-r from-brand to-brand-dark transition-all"
                    style={{ width: `${widthPercent}%` }}
                  />
                  {gmvNumber === 0 ? (
                    <span className="absolute inset-0 flex items-center px-2.5 text-[11px] text-ink-faint">
                      No released sales
                    </span>
                  ) : null}
                </div>
                <div className="text-left text-xs sm:text-right">
                  <p className="font-bold tabular-nums text-ink">{formatETB(month.gmv)}</p>
                  <p className="text-[11px] tabular-nums text-ink-muted">
                    {month.orders} order{month.orders === 1 ? "" : "s"} · fee {formatETB(month.commission)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        {/* Status breakdown */}
        <section className="em-card overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <h2 className="text-base font-bold text-ink">Orders by status</h2>
            <p className="mt-0.5 text-xs text-ink-muted">All orders currently in each state.</p>
          </div>
          {statusBreakdown.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={IconPackage} title="No orders yet" description="Order counts will appear once buyers start purchasing." compact />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-surface-muted/50 text-[11px] uppercase tracking-wide text-ink-faint">
                    <th scope="col" className="px-5 py-2.5 font-semibold">Status</th>
                    <th scope="col" className="px-5 py-2.5 text-right font-semibold">Orders</th>
                    <th scope="col" className="px-5 py-2.5 text-right font-semibold">Order value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {statusBreakdown.map((row) => (
                    <tr key={row.status}>
                      <td className="px-5 py-3">
                        <StatusBadge kind="order" status={row.status} />
                      </td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums text-ink">
                        {row.count.toLocaleString("en-US")}
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums text-ink-muted">
                        {formatETB(row.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Category breakdown */}
        <section className="em-card overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <h2 className="text-base font-bold text-ink">Released sales by category</h2>
            <p className="mt-0.5 text-xs text-ink-muted">Completed-order GMV and commission per category.</p>
          </div>
          {categoryBreakdown.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={IconChartBar}
                title="No released sales yet"
                description="Category performance appears once orders are completed and escrow is released."
                compact
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-surface-muted/50 text-[11px] uppercase tracking-wide text-ink-faint">
                    <th scope="col" className="px-5 py-2.5 font-semibold">Category</th>
                    <th scope="col" className="px-5 py-2.5 text-right font-semibold">Units</th>
                    <th scope="col" className="px-5 py-2.5 text-right font-semibold">GMV</th>
                    <th scope="col" className="px-5 py-2.5 text-right font-semibold">Commission</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {categoryBreakdown.map((row) => (
                    <tr key={row.categorySlug}>
                      <td className="px-5 py-3">
                        <Link href={`/category/${row.categorySlug}`} className="em-link text-sm font-semibold">
                          {row.categoryName}
                        </Link>
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums text-ink-muted">{row.units}</td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums text-ink">
                        {formatETB(row.gmv)}
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums text-ink-muted">
                        {formatETB(row.commission)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Top sellers */}
      <section className="em-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-ink">
              <IconBuildingStore className="size-4 text-brand" aria-hidden="true" />
              Top sellers by released GMV
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Sellers ranked by completed-order value. Commission is the platform&apos;s fee.
            </p>
          </div>
          <Link href="/admin/sellers" className="em-link inline-flex items-center gap-1 text-xs">
            Sellers &amp; KYC
            <IconArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
        {topSellers.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={IconBuildingStore}
              title="No seller sales released yet"
              description="When buyer orders are completed and escrow released, the top-earning stores will be ranked here."
              compact
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-muted/50 text-[11px] uppercase tracking-wide text-ink-faint">
                  <th scope="col" className="px-5 py-2.5 font-semibold">#</th>
                  <th scope="col" className="px-5 py-2.5 font-semibold">Store</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-semibold">Orders</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-semibold">GMV</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-semibold">Commission</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {topSellers.map((seller, index) => (
                  <tr key={seller.sellerId}>
                    <td className="px-5 py-3 font-mono text-xs text-ink-faint">{index + 1}</td>
                    <td className="px-5 py-3">
                      <Link href={`/seller/${seller.sellerId}`} className="em-link text-sm font-semibold">
                        {seller.storeName}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums text-ink-muted">
                      {seller.orders.toLocaleString("en-US")}
                    </td>
                    <td className="px-5 py-3 text-right font-semibold tabular-nums text-ink">
                      {formatETB(seller.gmv)}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums text-ink-muted">
                      {formatETB(seller.commission)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
