"use client";

import Link from "next/link";
import {
  IconCircleX,
  IconExternalLink,
  IconFileText,
  IconReceipt,
  IconShieldCheck,
} from "@tabler/icons-react";
import { reviewPaymentAction } from "@/actions/admin.actions";
import { DecisionForm, type DecisionOption } from "@/components/shared/DecisionForm";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/Badge";
import { formatDateTime } from "@/lib/utils/badges";
import { formatETB } from "@/lib/utils/money";
import type { PaymentQueueItem } from "@/types";

export interface PaymentProofReviewerProps {
  payment: PaymentQueueItem;
}

/**
 * One pending manual payment proof in the admin confirmation queue. Shows the
 * buyer's reference, the private receipt preview and the approve / reject form.
 */
export function PaymentProofReviewer({ payment }: PaymentProofReviewerProps) {
  const isImage = payment.receiptMimeType?.startsWith("image/") ?? false;
  const downloadUrl = payment.receiptFileId ? `/api/downloads/${payment.receiptFileId}` : null;
  const inlineUrl = `${downloadUrl}?inline=1`;
  const isPending = payment.status === "PENDING";

  const options: DecisionOption[] = [
    {
      value: "APPROVE",
      label: "Approve payment",
      tone: "primary",
      description:
        "Confirm the money is in your account. The order moves into escrow and the seller is notified to deliver.",
      confirm: {
        title: "Approve this payment?",
        description: `${formatETB(payment.amount)} for order ${payment.orderNumber} will be marked as received and held in escrow. The buyer will be notified and digital downloads unlock immediately.`,
        confirmLabel: "Approve & hold in escrow",
        variant: "primary",
      },
    },
    {
      value: "REJECT",
      label: "Reject proof",
      tone: "danger",
      requiresNote: true,
      noteLabel: "Reason for rejection",
      notePlaceholder:
        "e.g. The transaction reference was not found, the amount is short by ETB 100, or the receipt is unreadable. The buyer will see this and can submit a new proof.",
      confirm: {
        title: "Reject this payment proof?",
        description:
          "The buyer will be asked to send the transaction ID or a screenshot again. The order stays open and nothing is released to the seller.",
        confirmLabel: "Reject proof",
        variant: "danger",
      },
    },
  ];

  return (
    <article id={`payment-${payment.id}`} className="em-card scroll-mt-20 overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-surface-muted/50 px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/admin/orders/${payment.orderId}`}
              className="em-link inline-flex items-center gap-1 text-sm font-bold"
            >
              {payment.orderNumber}
              <IconExternalLink className="size-3.5" aria-hidden="true" />
            </Link>
            <StatusBadge kind="payment" status={payment.status} />
            {payment.unread ? <Badge tone="danger">New</Badge> : null}
            {payment.attemptNumber > 1 ? <Badge tone="neutral">Attempt #{payment.attemptNumber}</Badge> : null}
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            Submitted {formatDateTime(payment.createdAt)} · Buyer:{" "}
            <span className="font-medium text-ink">{payment.buyerName}</span> ({payment.buyerEmail})
          </p>
        </div>
        <div className="text-right">
          <p className="text-lg font-extrabold tabular-nums tracking-tight text-ink">
            {formatETB(payment.amount)}
          </p>
          <p className="text-xs text-ink-muted">
            Order total {formatETB(payment.orderTotal)}
          </p>
        </div>
      </div>

      <div className="grid gap-5 p-5 lg:grid-cols-[1.1fr_1fr]">
        {/* Proof details */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-line bg-surface-muted/40 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <IconReceipt className="size-4 text-brand" aria-hidden="true" />
              Buyer&apos;s payment details
            </p>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Paid to</dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {payment.provider}
                  {payment.accountNumber ? (
                    <span className="block break-words text-xs text-ink-muted">
                      {payment.accountNumber} · {payment.accountName}
                    </span>
                  ) : null}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                  Transaction ID
                </dt>
                <dd className="mt-0.5 break-all font-mono text-sm font-semibold text-ink">
                  {payment.transactionRef ?? "Not given, see screenshot"}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                  Payer name
                </dt>
                <dd className="mt-0.5 font-medium text-ink">{payment.payerName ?? "—"}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-line p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">Order items</p>
            <p className="mt-1 text-sm font-medium text-ink">{payment.itemsSummary}</p>
            <p className="mt-1 text-xs text-ink-muted">
              Seller{payment.sellerNames.length === 1 ? "" : "s"}:{" "}
              {payment.sellerNames.length > 0 ? payment.sellerNames.join(", ") : "—"}
            </p>
          </div>

          {!isPending && payment.rejectionReason ? (
            <div className="rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-3 text-sm text-danger">
              <p className="flex items-center gap-1.5 font-semibold">
                <IconCircleX className="size-4" aria-hidden="true" />
                Previously rejected
              </p>
              <p className="mt-1 text-xs leading-5">{payment.rejectionReason}</p>
            </div>
          ) : null}
        </div>

        {/* Receipt preview */}
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">Screenshot</p>
          {downloadUrl ? (
            <>
              <a
                href={inlineUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="focus-ring group block overflow-hidden rounded-2xl border border-line bg-surface-muted"
                title="Open screenshot in a new tab"
              >
                {isImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={inlineUrl}
                    alt={`Payment screenshot for order ${payment.orderNumber}`}
                    className="max-h-80 w-full bg-white object-contain"
                  />
                ) : (
                  <span className="flex h-44 flex-col items-center justify-center gap-2 bg-white text-ink-muted transition group-hover:text-brand-dark">
                    <IconFileText className="size-10 text-brand" aria-hidden="true" />
                    <span className="text-sm font-semibold">Open PDF receipt</span>
                    <span className="text-xs text-ink-faint">Opens in a new tab</span>
                  </span>
                )}
              </a>
              <div className="flex flex-wrap gap-2">
                <a
                  href={inlineUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="em-link inline-flex items-center gap-1.5 text-xs"
                >
                  <IconExternalLink className="size-3.5" aria-hidden="true" />
                  Open in new tab
                </a>
                <a href={downloadUrl} className="em-link inline-flex items-center gap-1.5 text-xs">
                  <IconShieldCheck className="size-3.5" aria-hidden="true" />
                  Download original
                </a>
              </div>
            </>
          ) : (
            <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-ink-muted">
              No screenshot. Look for the transaction ID in your {payment.provider} account.
            </p>
          )}
          {isPending ? (
            <p className="rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-xs leading-5 text-accent-dark">
              Check your own account first: a screenshot can be faked. Approving
              records your admin account in the audit log.
            </p>
          ) : null}
        </div>
      </div>

      {isPending ? (
        <div className="border-t border-line bg-surface-muted/30 px-5 py-4">
          <DecisionForm
            action={reviewPaymentAction}
            hiddenFields={{ paymentId: payment.id }}
            notesField="reason"
            options={options}
            submitLabel="Submit decision"
          />
        </div>
      ) : null}
    </article>
  );
}

export default PaymentProofReviewer;
