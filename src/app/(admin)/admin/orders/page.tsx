import type { Metadata } from "next";
import Link from "next/link";
import { IconArrowRight, IconExternalLink, IconScale } from "@tabler/icons-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { requireRole } from "@/lib/auth/guards";
import { formatDate, formatDateTime, ORDER_STATUS_META } from "@/lib/utils/badges";
import { firstParam, type SearchParamsRecord } from "@/lib/utils/catalog";
import { cn } from "@/lib/utils/cn";
import { formatETB } from "@/lib/utils/money";
import { listAdminOrders } from "@/server/queries/admin.queries";
import type { OrderStatus } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Orders & Escrow",
  description: "Inspect every Ethiomereb order, payment, escrow state and release eligibility.",
};

const STATUS_TABS: { value: OrderStatus | "ALL"; label: string }[] = [
  { value: "ALL", label: "All orders" },
  { value: "AWAITING_PAYMENT", label: ORDER_STATUS_META.AWAITING_PAYMENT.label },
  { value: "PAYMENT_UNDER_REVIEW", label: ORDER_STATUS_META.PAYMENT_UNDER_REVIEW.label },
  { value: "PAID_IN_ESCROW", label: ORDER_STATUS_META.PAID_IN_ESCROW.label },
  { value: "DELIVERED", label: ORDER_STATUS_META.DELIVERED.label },
  { value: "COMPLETED", label: ORDER_STATUS_META.COMPLETED.label },
  { value: "DISPUTED", label: ORDER_STATUS_META.DISPUTED.label },
  { value: "PAYMENT_REJECTED", label: ORDER_STATUS_META.PAYMENT_REJECTED.label },
  { value: "REFUNDED", label: ORDER_STATUS_META.REFUNDED.label },
  { value: "CANCELLED", label: ORDER_STATUS_META.CANCELLED.label },
];

interface AdminOrdersPageProps {
  searchParams: Promise<SearchParamsRecord>;
}

export default async function AdminOrdersPage({ searchParams }: AdminOrdersPageProps) {
  await requireRole("ADMIN", "/admin/orders");
  const raw = await searchParams;
  const statusRaw = firstParam(raw.status);
  const status: OrderStatus | "ALL" =
    statusRaw && statusRaw !== "ALL" && statusRaw in ORDER_STATUS_META
      ? (statusRaw as OrderStatus)
      : "ALL";

  const orders = await listAdminOrders({ status: status === "ALL" ? undefined : status, limit: 150 });
  const activeTab = STATUS_TABS.find((tab) => tab.value === status) ?? STATUS_TABS[0];
  const eligibleCount = orders.filter((order) => order.releaseEligible).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="em-eyebrow">Escrow ledger</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Orders &amp; escrow
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">
            Every order on Ethiomereb with its payment, escrow state and release timing. Open an
            order to inspect items, payments, deliveries and to release eligible escrow manually.
          </p>
        </div>
        <Button href="/admin/disputes" variant="outline" size="sm">
          <IconScale className="size-3.5" aria-hidden="true" />
          Refund requests
        </Button>
      </div>

      {eligibleCount > 0 ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-accent/30 bg-accent-soft px-4 py-3.5 text-xs leading-5 text-accent-dark">
          <IconScale className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>
            <strong className="font-semibold">{eligibleCount} order{eligibleCount === 1 ? " is" : "s are"} eligible for auto-release</strong>{" "}
            — the escrow time ended with no confirmation or dispute. You can release them
            from the order page or run the auto-release job from the{" "}
            <Link href="/admin" className="font-semibold underline underline-offset-2">
              overview
            </Link>
            .
          </p>
        </div>
      ) : null}

      {/* Status tabs */}
      <nav aria-label="Filter orders by status" className="scrollbar-none -mx-1 overflow-x-auto">
        <ul className="flex min-w-max items-center gap-1.5 px-1">
          {STATUS_TABS.map((tab) => {
            const active = tab.value === status;
            return (
              <li key={tab.value}>
                <Link
                  href={tab.value === "ALL" ? "/admin/orders" : `/admin/orders?status=${tab.value}`}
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

      {orders.length === 0 ? (
        <EmptyState
          icon={IconScale}
          title={status === "ALL" ? "No orders yet" : `No orders are “${activeTab.label}”`}
          description={
            status === "ALL"
              ? "When buyers place orders, they will appear here with payment and escrow details."
              : "Try another status tab to see other orders."
          }
          action={
            status === "ALL" ? (
              <Button href="/admin/payments" variant="outline">
                Payment queue
              </Button>
            ) : (
              <Button href="/admin/orders" variant="outline">
                View all orders
              </Button>
            )
          }
        />
      ) : (
        <section className="em-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
            <h2 className="text-sm font-bold text-ink">
              {activeTab.label} <span className="font-normal text-ink-faint">({orders.length})</span>
            </h2>
            <p className="text-[11px] text-ink-faint">Newest first · up to 150 orders</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-muted/50 text-[11px] uppercase tracking-wide text-ink-faint">
                  <th scope="col" className="px-5 py-2.5 font-semibold">Order</th>
                  <th scope="col" className="px-5 py-2.5 font-semibold">Buyer</th>
                  <th scope="col" className="px-5 py-2.5 font-semibold">Items &amp; sellers</th>
                  <th scope="col" className="px-5 py-2.5 font-semibold">Status</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-semibold">Total</th>
                  <th scope="col" className="px-5 py-2.5 font-semibold">Escrow</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-semibold">
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.map((order) => (
                  <tr key={order.id} className={cn("align-top", order.releaseEligible && "bg-accent-soft/30")}>
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="focus-ring rounded font-mono text-xs font-bold text-brand-dark hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                      <p className="mt-1 text-[11px] text-ink-faint">
                        Placed {formatDateTime(order.placedAt)}
                      </p>
                      {order.paidAt ? (
                        <p className="text-[11px] text-ink-faint">Paid {formatDate(order.paidAt)}</p>
                      ) : null}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-ink">{order.buyerName}</p>
                      <p className="mt-0.5 text-[11px] text-ink-muted">{order.buyerEmail}</p>
                    </td>
                    <td className="max-w-[220px] px-5 py-3.5">
                      <p className="text-xs font-medium text-ink">
                        {order.itemCount} item{order.itemCount === 1 ? "" : "s"}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-ink-muted" title={order.sellers.join(", ")}>
                        {order.sellers.join(", ") || "—"}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-col items-start gap-1.5">
                        <StatusBadge kind="order" status={order.status} />
                        {order.disputeStatus ? (
                          <StatusBadge kind="dispute" status={order.disputeStatus} />
                        ) : null}
                        {order.releaseEligible ? (
                          <Badge tone="accent">
                            <IconExternalLink className="size-3" aria-hidden="true" />
                            Release eligible
                          </Badge>
                        ) : null}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <p className="font-bold tabular-nums text-ink">{formatETB(order.total)}</p>
                      <p className="mt-0.5 text-[11px] text-ink-muted">
                        Fee {formatETB(order.platformFeeTotal)}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        Seller {formatETB(order.sellerEarningTotal)}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      {order.escrowStatus ? (
                        <>
                          <StatusBadge kind="escrow" status={order.escrowStatus} />
                          {order.escrowAmount ? (
                            <p className="mt-1 text-[11px] tabular-nums text-ink-muted">
                              {formatETB(order.escrowAmount)}
                            </p>
                          ) : null}
                          {order.escrowReleaseDueAt && order.escrowStatus === "HELD" ? (
                            <p className="mt-0.5 text-[11px] text-ink-faint">
                              Due {formatDate(order.escrowReleaseDueAt)}
                            </p>
                          ) : null}
                        </>
                      ) : (
                        <span className="text-xs text-ink-faint">No escrow yet</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="focus-ring inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-brand-dark hover:bg-brand-light"
                      >
                        Inspect
                        <IconArrowRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
