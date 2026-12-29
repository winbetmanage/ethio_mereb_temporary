import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  IconAlertCircle,
  IconCheck,
  IconClipboardList,
  IconClock,
  IconCoin,
  IconHourglass,
  IconLock,
  IconPackages,
  IconShieldExclamation,
  IconShoppingBag,
  IconWallet,
} from "@tabler/icons-react";
import { SalesChart } from "@/components/dashboard/SalesChart";
import { StatCard } from "@/components/dashboard/StatCard";
import { AddProductButton } from "@/components/seller/AddProductButton";
import { OrderFulfillmentCard } from "@/components/seller/OrderFulfillmentCard";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { requireSeller } from "@/lib/auth/guards";
import { formatDate } from "@/lib/utils/badges";
import { cn } from "@/lib/utils/cn";
import { formatETB, formatPercent } from "@/lib/utils/money";
import {
  getSellerAnalytics,
  getSellerDashboardStats,
  getSellerProfileSummary,
} from "@/server/queries/seller.queries";
import { releaseDueEscrows } from "@/server/services/escrow.service";
import { getSellerBalanceView } from "@/server/services/payout.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Overview" };

export default async function SellerOverviewPage() {
  const session = await requireSeller();
  const sellerId = session.sellerId;
  await releaseDueEscrows({ sellerId });
  const [stats, balance, store, analytics] = await Promise.all([
    getSellerDashboardStats(sellerId),
    getSellerBalanceView(sellerId),
    getSellerProfileSummary(sellerId),
    getSellerAnalytics(sellerId),
  ]);
  if (!store) redirect("/");

  const approved = store.status === "APPROVED";
  const hasDetails = Boolean(store.bio);
  const hasProducts = analytics.products.length > 0;
  const topProducts = analytics.products.filter((product) => product.units > 0).slice(0, 5);

  const setupSteps = [
    { label: "Create your account", done: true, href: null },
    { label: "Fill in your store details", done: hasDetails, href: "/seller-dashboard/store" },
    {
      label: "Add your payout account",
      done: Boolean(store.payoutMethod && store.payoutAccountNumber),
      href: "/seller-dashboard/payouts#account",
    },
    { label: "Get approved by an admin", done: approved, href: null },
    {
      label: "Add your first product",
      done: hasProducts,
      href: approved ? "/seller-dashboard/products/new" : null,
      locked: !approved && !hasProducts,
    },
  ];
  const showSetup = store.status !== "SUSPENDED" && setupSteps.some((step) => !step.done);

  const tasks = [
    {
      count: stats.toFulfillCount,
      label: "Orders to deliver",
      hint: "Buyers have paid and are waiting",
      href: "/seller-dashboard/orders",
      icon: IconClipboardList,
      tone: "bg-orange-100 text-orange-800",
    },
    {
      count: stats.needsChangesProducts,
      label: "Products to fix",
      hint: "Read the reviewer's notes and resubmit",
      href: "/seller-dashboard/products",
      icon: IconAlertCircle,
      tone: "bg-danger-soft text-danger",
    },
    {
      count: stats.pendingProducts,
      label: "Products in review",
      hint: "An admin is checking them",
      href: "/seller-dashboard/products?status=PENDING_REVIEW",
      icon: IconClock,
      tone: "bg-sky-100 text-sky-800",
    },
    {
      count: stats.activeProducts,
      label: "Products on sale",
      hint: "Buyers can see these now",
      href: "/seller-dashboard/products?status=APPROVED",
      icon: IconPackages,
      tone: "bg-brand-light text-brand-dark",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{store.storeName}</h1>
          <p className="mt-1 text-[15px] text-ink-muted">Welcome, {session.name.split(" ")[0]}.</p>
        </div>
        <AddProductButton approved={approved} />
      </div>

      {approved && balance.kycRequired ? (
        <Link
          href="/seller-dashboard/verification"
          className="focus-ring flex items-start gap-3 rounded-2xl bg-sun p-5 text-forest transition-opacity hover:opacity-90"
        >
          <IconShieldExclamation className="size-6 shrink-0" aria-hidden="true" />
          <span>
            <span className="block text-base font-bold">Verify your identity to keep getting paid</span>
            <span className="mt-0.5 block text-[15px] leading-6">{balance.kycReason}</span>
          </span>
        </Link>
      ) : null}

      {showSetup ? (
        <section className="em-card p-5">
          <h2 className="text-lg font-bold text-ink">Get your store ready</h2>
          <ol className="mt-4 grid gap-3 sm:grid-cols-2 2xl:grid-cols-5">
            {setupSteps.map((step, index) => {
              const content = (
                <>
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                      step.done ? "bg-brand-dark text-white" : "bg-white text-ink ring-1 ring-ink-faint",
                    )}
                  >
                    {step.done ? <IconCheck className="size-4" aria-hidden="true" /> : index + 1}
                  </span>
                  <span className="text-[15px] font-semibold leading-5 text-ink">
                    {step.label}
                    {step.done ? <span className="sr-only"> (done)</span> : null}
                  </span>
                  {step.locked ? <IconLock className="ml-auto size-4 shrink-0 text-ink-muted" aria-label="Locked" /> : null}
                </>
              );
              const className = "flex h-full min-h-16 items-center gap-3 rounded-xl bg-surface-muted p-3.5";
              return (
                <li key={step.label}>
                  {step.href && !step.done ? (
                    <Link href={step.href} className={cn(className, "focus-ring transition-colors hover:bg-brand-light")}>
                      {content}
                    </Link>
                  ) : (
                    <div className={className}>{content}</div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Items sold"
          value={analytics.totals.units.toLocaleString("en-US")}
          hint={`${analytics.thisMonth.units.toLocaleString("en-US")} this month`}
          icon={IconShoppingBag}
          tone="forest"
          href="/seller-dashboard/analytics"
        />
        <StatCard
          label="Total sales"
          value={formatETB(analytics.totals.sales)}
          hint={`${formatETB(analytics.thisMonth.sales)} this month`}
          icon={IconCoin}
          tone="sun"
          href="/seller-dashboard/analytics"
        />
        <StatCard
          label="Ready to withdraw"
          value={formatETB(balance.available)}
          hint={`Smallest payout is ${formatETB(balance.minPayout)}`}
          icon={IconWallet}
          tone="green"
          href="/seller-dashboard/payouts"
        />
        <StatCard
          label="Pending in escrow"
          value={formatETB(balance.escrowPending)}
          hint="Freed when buyers confirm or the time ends"
          icon={IconHourglass}
          tone="soft"
          href="/seller-dashboard/escrow"
        />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <section className="em-card p-5">
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-bold text-ink">Sales, last 6 months (ETB)</h2>
              <Link href="/seller-dashboard/analytics" className="em-link text-sm">
                See analytics
              </Link>
            </div>
            <SalesChart
              months={analytics.monthly}
              emptyText="Your monthly sales appear here after your first paid order."
            />
          </section>

          {stats.recentSales.length > 0 ? (
            <section>
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-bold text-ink">Latest orders</h2>
                <Link href="/seller-dashboard/orders" className="em-link text-sm">
                  See all orders
                </Link>
              </div>
              <div className="space-y-4">
                {stats.recentSales.map((item) => (
                  <OrderFulfillmentCard key={item.id} item={item} />
                ))}
              </div>
            </section>
          ) : null}
        </div>

        <aside className="grid min-w-0 gap-6 md:grid-cols-2 xl:grid-cols-1">
          <section className="em-card p-5">
            <h2 className="text-lg font-bold text-ink">Your work</h2>
            <ul className="mt-3 space-y-1">
              {tasks.map((task) => (
                <li key={task.label}>
                  <Link
                    href={task.href}
                    className="focus-ring -mx-2 flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-surface-muted"
                  >
                    <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", task.tone)}>
                      <task.icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-ink">{task.label}</span>
                      <span className="block text-[13px] leading-5 text-ink-muted">{task.hint}</span>
                    </span>
                    <span className="text-xl font-extrabold tabular-nums text-ink">{task.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          {topProducts.length > 0 ? (
            <section className="em-card p-5">
              <h2 className="text-lg font-bold text-ink">Best sellers</h2>
              <ol className="mt-3 divide-y divide-line">
                {topProducts.map((product) => (
                  <li key={product.id} className="flex items-baseline justify-between gap-3 py-2.5">
                    <span className="min-w-0 break-words text-[15px] font-medium text-ink">{product.title}</span>
                    <span className="shrink-0 text-sm tabular-nums text-ink-muted">{product.units} sold</span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {approved ? (
            <section className="em-card p-5">
              <h2 className="text-lg font-bold text-ink">Your commission</h2>
              <p className="mt-3 text-3xl font-extrabold tabular-nums text-ink">
                {formatPercent(store.commissionRate)}
              </p>
              <p className="mt-1 text-[15px] leading-6 text-ink-muted">
                {store.isNewSeller && store.newSellerWindowEndsAt
                  ? `New seller rate until ${formatDate(store.newSellerWindowEndsAt)}.`
                  : "Taken from each sale. Listing is free."}
              </p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                <StatusBadge kind="seller" status={store.status} />
                <StatusBadge kind="kyc" status={store.kycStatus} />
              </div>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
