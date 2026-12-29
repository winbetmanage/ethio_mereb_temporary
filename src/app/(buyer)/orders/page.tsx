import type { Metadata } from "next";
import Link from "next/link";
import { IconPackageOff } from "@tabler/icons-react";
import { OrderRow } from "@/components/buyer/OrderRow";
import { EmptyState } from "@/components/shared/EmptyState";
import { Pagination } from "@/components/storefront/Pagination";
import { Button } from "@/components/ui/Button";
import { requireRole } from "@/lib/auth/guards";
import { BUYER_ORDER_FILTERS } from "@/lib/utils/buyer-orders";
import { firstParam, type SearchParamsRecord } from "@/lib/utils/catalog";
import { cn } from "@/lib/utils/cn";
import { getBuyerContact, getBuyerOrders } from "@/server/queries/buyer.queries";
import { releaseDueEscrows } from "@/server/services/escrow.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "My orders" };

const PAGE_SIZE = 10;

function ordersHref(show: string, page = 1): string {
  const search = new URLSearchParams();
  if (show !== "all") search.set("show", show);
  if (page > 1) search.set("page", String(page));
  const query = search.toString();
  return query ? `/orders?${query}` : "/orders";
}

export default async function OrdersPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  const session = await requireRole("BUYER", "/orders");
  const raw = await searchParams;
  const show = firstParam(raw.show);
  const filter = BUYER_ORDER_FILTERS.find((item) => item.key === show) ?? BUYER_ORDER_FILTERS[0];
  const page = Math.max(1, Number.parseInt(firstParam(raw.page) ?? "1", 10) || 1);

  await releaseDueEscrows({ buyerId: session.id });
  const [results, contact] = await Promise.all([
    getBuyerOrders(session.id, { statuses: filter.statuses ?? undefined, page, pageSize: PAGE_SIZE }),
    getBuyerContact(session.id),
  ]);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">My orders</h1>

      <nav aria-label="Filter orders">
        <ul className="flex flex-wrap gap-2">
          {BUYER_ORDER_FILTERS.map((item) => {
            const active = item.key === filter.key;
            return (
              <li key={item.key}>
                <Link
                  href={ordersHref(item.key)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "focus-ring inline-flex h-10 items-center rounded-full border px-4 text-sm font-semibold transition-colors",
                    active
                      ? "border-brand-dark bg-brand-dark text-white"
                      : "border-line bg-white text-ink-muted hover:border-brand/40 hover:text-brand-dark",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {results.items.length === 0 ? (
        <EmptyState
          icon={IconPackageOff}
          title={filter.key === "all" ? "You have no orders yet" : "No orders here"}
          description={filter.key === "all" ? "When you buy something, you can follow it here." : undefined}
          action={
            filter.key === "all" ? (
              <Button href="/catalog" size="lg">
                Find products
              </Button>
            ) : (
              <Button href="/orders" variant="outline">
                See all orders
              </Button>
            )
          }
        />
      ) : (
        <>
          <ul className="space-y-3">
            {results.items.map((order) => (
              <OrderRow key={order.id} order={order} contact={contact} />
            ))}
          </ul>
          <Pagination
            className="mt-8"
            page={results.page}
            totalPages={results.totalPages}
            hrefFor={(nextPage) => ordersHref(filter.key, nextPage)}
          />
        </>
      )}
    </div>
  );
}
