import type { Metadata } from "next";
import Link from "next/link";
import { IconClipboardList, IconInfoCircle } from "@tabler/icons-react";
import { OrderFulfillmentCard } from "@/components/seller/OrderFulfillmentCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/Button";
import { requireSeller } from "@/lib/auth/guards";
import { firstParam, type SearchParamsRecord } from "@/lib/utils/catalog";
import { cn } from "@/lib/utils/cn";
import { listSellerOrderItems } from "@/server/queries/seller.queries";
import type { SellerOrderItemView } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Orders & delivery",
  description: "Fulfill paid orders: deliver service packs, website packs and preorders while escrow protects payment.",
};

type FilterKey = "ALL" | "TO_DELIVER" | "DELIVERED" | "COMPLETED" | "DISPUTED" | "REFUNDED";

const FILTERS: { value: FilterKey; label: string; match: (item: SellerOrderItemView) => boolean }[] = [
  { value: "ALL", label: "All sales", match: () => true },
  { value: "TO_DELIVER", label: "To deliver", match: (item) => item.canDeliver },
  {
    value: "DELIVERED",
    label: "Awaiting buyer",
    match: (item) => Boolean(item.deliveredAt) && item.orderStatus === "DELIVERED",
  },
  { value: "COMPLETED", label: "Completed", match: (item) => item.orderStatus === "COMPLETED" },
  { value: "DISPUTED", label: "Disputed", match: (item) => item.orderStatus === "DISPUTED" },
  { value: "REFUNDED", label: "Refunded", match: (item) => item.orderStatus === "REFUNDED" },
];

interface SellerOrdersPageProps {
  searchParams: Promise<SearchParamsRecord>;
}

export default async function SellerOrdersPage({ searchParams }: SellerOrdersPageProps) {
  const session = await requireSeller();
  const raw = await searchParams;
  const items = await listSellerOrderItems(session.sellerId);

  const filterRaw = firstParam(raw.filter);
  const active = FILTERS.find((filter) => filter.value === filterRaw) ?? FILTERS[0];

  const counts = new Map<FilterKey, number>();
  for (const filter of FILTERS) {
    counts.set(filter.value, items.filter(filter.match).length);
  }
  const visible = items.filter(active.match);
  const tabs = FILTERS.filter(
    (filter) => filter.value === "ALL" || (counts.get(filter.value) ?? 0) > 0 || filter.value === active.value,
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="em-eyebrow">Fulfillment</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Orders &amp; delivery
        </h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">
          Every item here has been paid and the buyer&apos;s money is held in escrow. Deliver the
          work with files and a clear note — escrow releases when the buyer confirms or
          the escrow time ends.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-brand/20 bg-brand-light/50 px-4 py-3.5 text-xs leading-5 text-brand-dark">
        <IconInfoCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          <strong className="font-semibold">Digital downloads</strong> unlock for the buyer the
          moment payment is confirmed — nothing to deliver. For{" "}
          <strong className="font-semibold">service packs, website packs and preorders</strong>, attach
          deliverables and mark the item delivered below. Never move work or payments off the
          platform.
        </p>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={IconClipboardList}
          title="No paid orders yet"
          description="When a buyer's payment is confirmed and held in escrow, their items will appear here so you can deliver them."
          action={
            <Button href="/seller-dashboard/products" variant="outline">
              Manage my products
            </Button>
          }
        />
      ) : (
        <>
          <nav aria-label="Filter sales" className="scrollbar-none -mx-1 overflow-x-auto">
            <ul className="flex min-w-max items-center gap-1.5 px-1">
              {tabs.map((filter) => {
                const isActive = filter.value === active.value;
                return (
                  <li key={filter.value}>
                    <Link
                      href={
                        filter.value === "ALL"
                          ? "/seller-dashboard/orders"
                          : `/seller-dashboard/orders?filter=${filter.value}`
                      }
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "focus-ring inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
                        isActive
                          ? "border-brand bg-brand text-white shadow-sm"
                          : "border-line bg-white text-ink-muted hover:border-brand/40 hover:text-brand-dark",
                      )}
                    >
                      {filter.label}
                      <span
                        className={cn(
                          "rounded-full px-1.5 text-[10px] tabular-nums",
                          isActive ? "bg-white/20 text-white" : "bg-surface-muted text-ink-muted",
                        )}
                      >
                        {counts.get(filter.value) ?? 0}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {visible.length === 0 ? (
            <EmptyState
              icon={IconClipboardList}
              title={`Nothing under “${active.label}”`}
              description="Try another tab to see your other sales."
              action={
                <Button href="/seller-dashboard/orders" variant="outline">
                  View all sales
                </Button>
              }
              compact
            />
          ) : (
            <div className="space-y-4">
              {visible.map((item) => (
                <OrderFulfillmentCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
