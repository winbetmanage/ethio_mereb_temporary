import type { Metadata } from "next";
import { IconCoin, IconPercentage, IconReceipt, IconShoppingBag } from "@tabler/icons-react";
import { SalesChart } from "@/components/dashboard/SalesChart";
import { StatCard } from "@/components/dashboard/StatCard";
import { AddProductButton } from "@/components/seller/AddProductButton";
import { ProductSalesTable } from "@/components/seller/ProductSalesTable";
import { requireSeller } from "@/lib/auth/guards";
import { formatETB } from "@/lib/utils/money";
import { getSellerAnalytics } from "@/server/queries/seller.queries";
import type { SellerPeriodSales } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Analytics" };

const plural = (count: number, word: string) => `${count.toLocaleString("en-US")} ${word}${count === 1 ? "" : "s"}`;

function comparison(thisMonth: SellerPeriodSales, lastMonth: SellerPeriodSales): string {
  const now = Number(thisMonth.sales);
  const before = Number(lastMonth.sales);
  if (before === 0) return now > 0 ? "You had no sales last month." : "No sales this month or last month.";
  const change = Math.round(((now - before) / before) * 100);
  if (change === 0) return "About the same as all of last month.";
  return `${Math.abs(change)}% ${change > 0 ? "more" : "less"} than all of last month.`;
}

export default async function SellerAnalyticsPage() {
  const session = await requireSeller();
  const { totals, thisMonth, lastMonth, monthly, products } = await getSellerAnalytics(session.sellerId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Analytics</h1>
        <p className="mt-1 text-[15px] text-ink-muted">
          All your paid orders. Refunded and unpaid orders are not counted.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Items sold" value={totals.units.toLocaleString("en-US")} hint={`In ${plural(totals.orders, "order")}`} icon={IconShoppingBag} tone="forest" />
        <StatCard label="Total sales" value={formatETB(totals.sales)} hint="What buyers paid" icon={IconReceipt} tone="sun" />
        <StatCard label="You earn" value={formatETB(totals.earnings)} hint="After commission" icon={IconCoin} tone="green" />
        <StatCard label="Commission" value={formatETB(totals.fees)} hint={`Average order ${formatETB(totals.averageOrder)}`} icon={IconPercentage} tone="soft" />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="em-card p-5">
          <h2 className="mb-5 text-lg font-bold text-ink">Sales, last 6 months (ETB)</h2>
          <SalesChart months={monthly} emptyText="Your monthly sales appear here after your first paid order." />
        </section>

        <section className="em-card p-5">
          <h2 className="text-lg font-bold text-ink">This month</h2>
          <p className="mt-3 break-words text-3xl font-extrabold tabular-nums tracking-tight text-ink">
            {formatETB(thisMonth.sales)}
          </p>
          <p className="mt-1 text-[15px] leading-6 text-ink-muted">{comparison(thisMonth, lastMonth)}</p>
          <dl className="mt-5 grid grid-cols-[1fr_auto_auto] gap-x-5 gap-y-3 border-t border-line pt-4 text-[15px]">
            <dt className="text-sm text-ink-muted"><span className="sr-only">Period</span></dt>
            <dd className="text-right text-sm text-ink-muted">This month</dd>
            <dd className="text-right text-sm text-ink-muted">Last month</dd>
            <dt className="text-ink-muted">Items sold</dt>
            <dd className="text-right font-semibold tabular-nums text-ink">{thisMonth.units}</dd>
            <dd className="text-right tabular-nums text-ink-muted">{lastMonth.units}</dd>
            <dt className="text-ink-muted">Orders</dt>
            <dd className="text-right font-semibold tabular-nums text-ink">{thisMonth.orders}</dd>
            <dd className="text-right tabular-nums text-ink-muted">{lastMonth.orders}</dd>
          </dl>
        </section>
      </div>

      <section className="em-card p-5">
        <h2 className="mb-5 text-lg font-bold text-ink">Sales by product</h2>
        {products.length > 0 ? (
          <ProductSalesTable products={products} />
        ) : (
          <div className="flex flex-col items-start gap-4 rounded-xl bg-surface-muted p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[15px] text-ink">Each product you add gets its own sales figures here.</p>
            <AddProductButton approved={session.sellerStatus === "APPROVED"} />
          </div>
        )}
      </section>
    </div>
  );
}
