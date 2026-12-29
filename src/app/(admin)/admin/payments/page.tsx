import type { Metadata } from "next";
import Link from "next/link";
import { IconCircleCheck, IconCircleX, IconInfoCircle, IconReceipt } from "@tabler/icons-react";
import { MarkRead } from "@/components/dashboard/MarkRead";
import { PaymentProofReviewer } from "@/components/admin/PaymentProofReviewer";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/Button";
import { requireRole } from "@/lib/auth/guards";
import { PAYMENT_STATUS_META } from "@/lib/utils/badges";
import { firstParam, type SearchParamsRecord } from "@/lib/utils/catalog";
import { cn } from "@/lib/utils/cn";
import { listPaymentQueue } from "@/server/queries/admin.queries";
import type { PaymentStatus } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Payments",
  description: "Check the payments buyers sent.",
};

const TABS: { value: PaymentStatus; label: string; icon: typeof IconReceipt }[] = [
  { value: "PENDING", label: PAYMENT_STATUS_META.PENDING.label, icon: IconReceipt },
  { value: "APPROVED", label: PAYMENT_STATUS_META.APPROVED.label, icon: IconCircleCheck },
  { value: "REJECTED", label: PAYMENT_STATUS_META.REJECTED.label, icon: IconCircleX },
];

interface AdminPaymentsPageProps {
  searchParams: Promise<SearchParamsRecord>;
}

export default async function AdminPaymentsPage({ searchParams }: AdminPaymentsPageProps) {
  await requireRole("ADMIN", "/admin/payments");
  const raw = await searchParams;
  const statusRaw = firstParam(raw.status);
  const status: PaymentStatus =
    statusRaw && statusRaw in PAYMENT_STATUS_META ? (statusRaw as PaymentStatus) : "PENDING";

  const payments = await listPaymentQueue(status, 60);
  const activeTab = TABS.find((tab) => tab.value === status) ?? TABS[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="em-eyebrow">Manual payments</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Payment verification
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">
            Buyers send money to your accounts, then give a transaction ID or a screenshot. When you
            approve, the money is held in escrow and the buyer can download right away.
          </p>
        </div>
        <Button href="/admin/orders" variant="outline" size="sm">
          All orders
        </Button>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-brand/20 bg-brand-light/50 px-4 py-3.5 text-xs leading-5 text-brand-dark">
        <IconInfoCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          <strong className="font-semibold">Before approving:</strong> open your own account
          and check that the money arrived and the amount is right. A screenshot alone is not proof.
          When in doubt, reject with a clear reason and the buyer can try again.
        </p>
      </div>

      {/* Status tabs */}
      <nav aria-label="Filter payments by status" className="scrollbar-none -mx-1 overflow-x-auto">
        <ul className="flex min-w-max items-center gap-1.5 px-1">
          {TABS.map((tab) => {
            const active = tab.value === status;
            return (
              <li key={tab.value}>
                <Link
                  href={tab.value === "PENDING" ? "/admin/payments" : `/admin/payments?status=${tab.value}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "focus-ring inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
                    active
                      ? "border-brand bg-brand text-white shadow-sm"
                      : "border-line bg-white text-ink-muted hover:border-brand/40 hover:text-brand-dark",
                  )}
                >
                  <tab.icon className="size-3.5" aria-hidden="true" />
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {payments.length === 0 ? (
        <EmptyState
          icon={activeTab.icon}
          title={
            status === "PENDING"
              ? "No payments waiting for review"
              : status === "APPROVED"
                ? "No approved payments yet"
                : "No rejected payments yet"
          }
          description={
            status === "PENDING"
              ? "When a buyer pays, it will appear here for verification. Check back shortly."
              : status === "APPROVED"
                ? "Payments you approve move into escrow and are listed here for your records."
                : "Payment proofs you reject are listed here with the reason shown to the buyer."
          }
          action={
            status === "PENDING" ? (
              <Button href="/admin/orders" variant="outline">
                Browse all orders
              </Button>
            ) : (
              <Button href="/admin/payments" variant="outline">
                Back to pending queue
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          <p className="text-xs font-medium text-ink-muted">
            {payments.length} payment{payments.length === 1 ? "" : "s"} ·{" "}
            {activeTab.label.toLowerCase()}
          </p>
          <MarkRead ids={payments.filter((payment) => payment.unread).map((payment) => payment.id)} />
          {payments.map((payment) => (
            <PaymentProofReviewer key={payment.id} payment={payment} />
          ))}
        </div>
      )}
    </div>
  );
}
