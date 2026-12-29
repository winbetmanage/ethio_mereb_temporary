import type { Metadata } from "next";
import Link from "next/link";
import { IconInfoCircle, IconReceiptRefund } from "@tabler/icons-react";
import { DisputeResolver } from "@/components/admin/DisputeResolver";
import { MarkRead } from "@/components/dashboard/MarkRead";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/Button";
import { requireRole } from "@/lib/auth/guards";
import { DISPUTE_STATUS_META, formatDateTime } from "@/lib/utils/badges";
import { firstParam, type SearchParamsRecord } from "@/lib/utils/catalog";
import { cn } from "@/lib/utils/cn";
import { listDisputes } from "@/server/queries/admin.queries";
import type { DisputeStatus } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Refund requests",
  description: "Decide refund requests: refund the buyer or pay the seller.",
};

const TABS: { value: DisputeStatus | "ALL"; label: string }[] = [
  { value: "ALL", label: "All requests" },
  { value: "OPEN", label: DISPUTE_STATUS_META.OPEN.label },
  { value: "UNDER_REVIEW", label: DISPUTE_STATUS_META.UNDER_REVIEW.label },
  { value: "RESOLVED_REFUND_BUYER", label: DISPUTE_STATUS_META.RESOLVED_REFUND_BUYER.label },
  { value: "RESOLVED_RELEASE_SELLER", label: DISPUTE_STATUS_META.RESOLVED_RELEASE_SELLER.label },
];

function isActiveDispute(status: DisputeStatus): boolean {
  return status === "OPEN" || status === "UNDER_REVIEW";
}

interface AdminDisputesPageProps {
  searchParams: Promise<SearchParamsRecord>;
}

export default async function AdminDisputesPage({ searchParams }: AdminDisputesPageProps) {
  await requireRole("ADMIN", "/admin/disputes");
  const raw = await searchParams;
  const statusRaw = firstParam(raw.status);
  const status: DisputeStatus | "ALL" =
    statusRaw && statusRaw !== "ALL" && statusRaw in DISPUTE_STATUS_META
      ? (statusRaw as DisputeStatus)
      : "ALL";

  const allDisputes = await listDisputes();
  const activeCount = allDisputes.filter((dispute) => isActiveDispute(dispute.status)).length;

  const filtered =
    status === "ALL" ? allDisputes : allDisputes.filter((dispute) => dispute.status === status);
  // Open cases first within the selected view, then newest first.
  const disputes = [...filtered].sort((a, b) => {
    const activeDelta = Number(isActiveDispute(b.status)) - Number(isActiveDispute(a.status));
    if (activeDelta !== 0) return activeDelta;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const activeTab = TABS.find((tab) => tab.value === status) ?? TABS[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Refund requests
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">
            {activeCount > 0
              ? `${activeCount} waiting for your decision. The money is on hold until then.`
              : "Nothing is waiting for a decision."}
          </p>
        </div>
        <Button href="/admin/orders" variant="outline" size="sm">
          Orders &amp; escrow
        </Button>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-brand/20 bg-brand-light/50 px-4 py-3.5 text-sm leading-6 text-brand-dark">
        <IconInfoCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          Contact the buyer if you need to know more. <strong className="font-semibold">Refund buyer</strong> takes
          the money from the seller&apos;s escrow, and you then send it back to the buyer yourself.{" "}
          <strong className="font-semibold">Pay seller</strong> frees the money to the seller and finishes the order.
          The buyer sees your notes.
        </p>
      </div>

      {/* Status tabs */}
      <nav aria-label="Filter refund requests" className="scrollbar-none -mx-1 overflow-x-auto">
        <ul className="flex min-w-max items-center gap-1.5 px-1">
          {TABS.map((tab) => {
            const active = tab.value === status;
            return (
              <li key={tab.value}>
                <Link
                  href={tab.value === "ALL" ? "/admin/disputes" : `/admin/disputes?status=${tab.value}`}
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

      {disputes.length === 0 ? (
        <EmptyState
          icon={IconReceiptRefund}
          title={
            status === "ALL"
              ? "No refund requests yet"
              : `Nothing under “${activeTab.label}”`
          }
          description={
            status === "ALL"
              ? "Buyers can ask for a refund until the escrow time ends."
              : "Try another tab."
          }
          action={
            status === "ALL" ? (
              <Button href="/admin/orders" variant="outline">
                Browse orders
              </Button>
            ) : (
              <Button href="/admin/disputes" variant="outline">
                See all requests
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          <MarkRead ids={disputes.filter((dispute) => dispute.unread).map((dispute) => dispute.id)} />
          <p className="text-xs font-medium text-ink-muted">
            {disputes.length} request{disputes.length === 1 ? "" : "s"} · waiting first · updated{" "}
            {formatDateTime(new Date())}
          </p>
          {disputes.map((dispute) => (
            <DisputeResolver key={dispute.id} dispute={dispute} />
          ))}
        </div>
      )}
    </div>
  );
}
