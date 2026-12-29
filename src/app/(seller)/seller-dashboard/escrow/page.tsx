import type { Metadata } from "next";
import Link from "next/link";
import { IconArrowBackUp, IconHourglass, IconLockOpen } from "@tabler/icons-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { requireSeller } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/utils/badges";
import { firstParam, type SearchParamsRecord } from "@/lib/utils/catalog";
import { cn } from "@/lib/utils/cn";
import { formatETB } from "@/lib/utils/money";
import { getSellerEscrow } from "@/server/queries/seller.queries";
import { releaseDueEscrows } from "@/server/services/escrow.service";
import { getMarketplaceRules } from "@/server/services/settings.service";
import type { EscrowReleaseMode, SellerEscrowGroup, SellerEscrowView } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Escrow" };

const GROUPS = [
  { key: "pending", label: "Pending in escrow", icon: IconHourglass, empty: "No money is waiting in escrow." },
  { key: "freed", label: "Freed from escrow", icon: IconLockOpen, empty: "No money has been freed yet." },
  { key: "refunded", label: "Returned to buyers", icon: IconArrowBackUp, empty: "Nothing was returned to a buyer." },
] as const;

const FREED_BECAUSE: Record<EscrowReleaseMode, string> = {
  BUYER_CONFIRMED: "The buyer confirmed",
  AUTO_DUE: "The escrow time ended",
  ADMIN_MANUAL: "Released by an admin",
  DISPUTE_RESOLUTION: "Refund request turned down",
};

function Status({ item }: { item: SellerEscrowView["items"][number] }) {
  if (item.status === "FROZEN") {
    return (
      <>
        <Badge tone="danger">Refund asked</Badge>
        <span>On hold until an admin decides</span>
      </>
    );
  }
  if (item.status === "RELEASED") {
    return (
      <>
        <Badge tone="success">Freed</Badge>
        <span>
          {item.releaseMode ? `${FREED_BECAUSE[item.releaseMode]}, ` : ""}
          {formatDateTime(item.settledAt)}
        </span>
      </>
    );
  }
  if (item.status === "REFUNDED") {
    return (
      <>
        <Badge tone="neutral">Returned</Badge>
        <span>{formatDateTime(item.settledAt)}</span>
      </>
    );
  }
  return item.releaseDueAt ? (
    <>
      <Badge tone="info">Pending</Badge>
      <span>Freed on {formatDateTime(item.releaseDueAt)}, or sooner if the buyer confirms</span>
    </>
  ) : (
    <>
      <Badge tone="warning">Waiting for delivery</Badge>
      <span>The escrow time starts when you deliver</span>
    </>
  );
}

export default async function SellerEscrowPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  const session = await requireSeller();
  const show = firstParam((await searchParams).show);
  const current = GROUPS.find((group) => group.key === show) ?? GROUPS[0];

  await releaseDueEscrows({ sellerId: session.sellerId });
  const [escrow, rules] = await Promise.all([
    getSellerEscrow(session.sellerId, current.key),
    getMarketplaceRules(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Escrow</h1>
          <p className="mt-1 max-w-2xl text-[15px] leading-6 text-ink-muted">
            We keep each payment for {rules.escrow.holdText} after delivery. It is freed when the buyer confirms or
            the time ends.
          </p>
        </div>
        <Button href="/seller-dashboard/payouts" variant="outline">
          Withdraw money
        </Button>
      </div>

      <nav aria-label="Escrow money" className="grid gap-3 sm:grid-cols-3">
        {GROUPS.map((group) => (
          <GroupLink key={group.key} group={group} active={group.key === current.key} total={escrow.totals[group.key]} />
        ))}
      </nav>

      {escrow.items.length === 0 ? (
        <EmptyState icon={current.icon} title={current.empty} compact />
      ) : (
        <section aria-label={current.label} className="em-card overflow-hidden">
          <ul className="divide-y divide-line">
            {escrow.items.map((item) => (
              <li key={item.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                <div className="min-w-0">
                  <p className="break-words text-base font-bold text-ink">{item.title}</p>
                  <p className="mt-0.5 text-sm text-ink-muted">
                    {item.buyerName} · {item.orderNumber}
                  </p>
                  <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-ink-muted">
                    <Status item={item} />
                  </p>
                </div>
                <p className="shrink-0 text-lg font-extrabold tabular-nums text-ink">{formatETB(item.earning)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {escrow.totals[current.key].count > escrow.items.length ? (
        <p className="text-sm text-ink-muted">Showing the latest {escrow.items.length}.</p>
      ) : null}
    </div>
  );
}

function GroupLink({
  group,
  active,
  total,
}: {
  group: (typeof GROUPS)[number];
  active: boolean;
  total: SellerEscrowView["totals"][SellerEscrowGroup];
}) {
  return (
    <Link
      href={group.key === "pending" ? "/seller-dashboard/escrow" : `/seller-dashboard/escrow?show=${group.key}`}
      aria-current={active ? "page" : undefined}
      className={cn(
        "focus-ring rounded-2xl border p-4 transition-colors",
        active ? "border-brand-dark bg-brand-dark text-white" : "border-line bg-white text-ink hover:border-brand/40",
      )}
    >
      <span className="flex items-center gap-2 text-sm font-semibold">
        <group.icon className="size-5" aria-hidden="true" />
        {group.label}
      </span>
      <span className="mt-2 block text-2xl font-extrabold tabular-nums tracking-tight">{formatETB(total.amount)}</span>
      <span className={cn("mt-0.5 block text-sm", active ? "text-white/85" : "text-ink-muted")}>
        {total.count} {total.count === 1 ? "sale" : "sales"}
      </span>
    </Link>
  );
}
