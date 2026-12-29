"use client";

import Link from "next/link";
import {
  IconExternalLink,
  IconFileText,
  IconGavel,
  IconLock,
  IconShieldExclamation,
  IconSnowflake,
} from "@tabler/icons-react";
import { resolveDisputeAction } from "@/actions/admin.actions";
import { DecisionForm, type DecisionOption } from "@/components/shared/DecisionForm";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/Badge";
import { DISPUTE_REASON_LABELS, formatDateTime, PRODUCT_TYPE_META } from "@/lib/utils/badges";
import { formatETB } from "@/lib/utils/money";
import type { AdminDisputeItem } from "@/types";

export interface DisputeResolverProps {
  dispute: AdminDisputeItem;
}

const RESOLUTION_OPTIONS: DecisionOption[] = [
  {
    value: "REFUND_BUYER",
    label: "Refund buyer",
    tone: "danger",
    requiresNote: true,
    noteLabel: "Resolution notes",
    notePlaceholder:
      "Explain why the buyer is being refunded. Both the buyer and seller can see these notes. Minimum 10 characters.",
    confirm: {
      title: "Refund the buyer?",
      description:
        "The seller loses this sale. You must send the money back to the buyer yourself, using the contact they gave. This cannot be undone.",
      confirmLabel: "Refund buyer",
      variant: "danger",
    },
  },
  {
    value: "RELEASE_SELLER",
    label: "Pay seller",
    tone: "primary",
    requiresNote: true,
    noteLabel: "Resolution notes",
    notePlaceholder:
      "Explain why the seller is being paid. Both the buyer and seller can see these notes. Minimum 10 characters.",
    confirm: {
      title: "Pay the seller?",
      description:
        "The money is freed to the seller and the buyer gets no refund. This cannot be undone.",
      confirmLabel: "Pay seller",
      variant: "primary",
    },
  },
];

/**
 * One refund request. Open requests can be decided in favour
 * of the buyer (refund) or the seller (release); closed ones show the outcome.
 */
export function DisputeResolver({ dispute }: DisputeResolverProps) {
  const isOpen = dispute.status === "OPEN" || dispute.status === "UNDER_REVIEW";

  return (
    <article id={`refund-${dispute.id}`} className="em-card scroll-mt-24 overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-surface-muted/50 px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge kind="dispute" status={dispute.status} />
            <Link
              href={`/admin/orders/${dispute.orderId}`}
              className="em-link inline-flex items-center gap-1 text-sm font-bold"
            >
              {dispute.orderNumber}
              <IconExternalLink className="size-3.5" aria-hidden="true" />
            </Link>
            <StatusBadge kind="order" status={dispute.orderStatus} />
          </div>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted">
            <span>Asked by {dispute.raisedByName} ({dispute.raisedByEmail})</span>
            <span aria-hidden="true">·</span>
            <span>{formatDateTime(dispute.createdAt)}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-lg font-extrabold tabular-nums tracking-tight text-ink">
            {formatETB(dispute.escrowAmount ?? dispute.orderTotal)}
          </p>
          <p className="text-xs text-ink-muted">
            {dispute.escrowStatus ? `Escrow ${dispute.escrowStatus.toLowerCase()}` : "Escrow frozen"}
            {dispute.escrowFrozenAt ? ` since ${formatDateTime(dispute.escrowFrozenAt)}` : ""}
          </p>
        </div>
      </div>

      <div className="grid gap-5 p-5 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-4">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-faint">
              <IconShieldExclamation className="size-3.5 text-danger" aria-hidden="true" />
              Reason
            </p>
            <p className="mt-1 text-sm font-bold text-ink">
              {DISPUTE_REASON_LABELS[dispute.reason] ?? dispute.reason}
            </p>
          </div>

          <div className="rounded-2xl border border-brand/25 bg-brand-light/50 p-4">
            <p className="text-sm font-semibold text-brand-dark">Reach the buyer at</p>
            <p className="mt-0.5 break-words text-lg font-bold text-ink">
              <a
                href={dispute.contact.includes("@") ? `mailto:${dispute.contact}` : `tel:${dispute.contact.replace(/[^+\d]/g, "")}`}
                className="focus-ring rounded hover:underline"
              >
                {dispute.contact}
              </a>
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface-muted/40 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
              What the buyer wrote
            </p>
            <p className="mt-2 whitespace-pre-line text-sm leading-6 text-ink">{dispute.description}</p>
          </div>

          {dispute.evidenceFileId ? (
            <a
              href={`/api/downloads/${dispute.evidenceFileId}`}
              className="focus-ring flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-3.5 py-3 text-sm transition hover:border-brand/40"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <IconFileText className="size-4 shrink-0 text-brand" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                    Evidence attached
                  </span>
                  <span className="block truncate font-medium text-ink">
                    {dispute.evidenceFileName ?? "Download evidence"}
                  </span>
                </span>
              </span>
              <span className="em-link shrink-0 text-xs">Download</span>
            </a>
          ) : (
            <p className="text-xs text-ink-faint">No file was attached.</p>
          )}

          {!isOpen ? (
            <div className="rounded-2xl border border-brand/25 bg-brand-light/50 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-brand-dark">
                <IconGavel className="size-4" aria-hidden="true" />
                Resolved {formatDateTime(dispute.resolvedAt)}
              </p>
              {dispute.resolutionNotes ? (
                <p className="mt-1.5 whitespace-pre-line text-sm leading-6 text-ink">{dispute.resolutionNotes}</p>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-line p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">Order items</p>
            <ul className="mt-2.5 space-y-2">
              {dispute.items.map((item, index) => (
                <li key={`${item.title}-${index}`} className="text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-medium text-ink">{item.title}</span>
                    <span className="shrink-0 font-semibold tabular-nums text-ink">{formatETB(item.lineTotal)}</span>
                  </div>
                  <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                    <Badge tone={PRODUCT_TYPE_META[item.type].tone}>{PRODUCT_TYPE_META[item.type].shortLabel}</Badge>
                    <span>
                      {item.deliveredAt ? `Delivered ${formatDateTime(item.deliveredAt)}` : "Not yet delivered"}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <dl className="grid gap-2 rounded-2xl border border-line bg-surface-muted/40 p-4 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-muted">Buyer</dt>
              <dd className="font-medium text-ink">{dispute.buyerName}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-muted">Seller{dispute.sellerNames.length === 1 ? "" : "s"}</dt>
              <dd className="text-right font-medium text-ink">
                {dispute.sellerNames.length > 0 ? dispute.sellerNames.join(", ") : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-muted">Order total</dt>
              <dd className="font-semibold tabular-nums text-ink">{formatETB(dispute.orderTotal)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-muted">Escrow</dt>
              <dd className="font-medium text-ink">
                {dispute.escrowStatus ? (
                  <StatusBadge kind="escrow" status={dispute.escrowStatus} />
                ) : (
                  "—"
                )}
              </dd>
            </div>
          </dl>

          {isOpen ? (
            <div className="rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-xs leading-5 text-danger">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <IconSnowflake className="size-3.5" aria-hidden="true" />
                Escrow is frozen
              </span>{" "}
              while this dispute is open. Review both sides carefully before deciding — the resolution is final
              and recorded in the audit log.
            </div>
          ) : null}
        </div>
      </div>

      {isOpen ? (
        <div className="border-t border-line bg-surface-muted/30 px-5 py-4">
          <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-faint">
            <IconLock className="size-3.5" aria-hidden="true" />
            Resolve this dispute
          </p>
          <DecisionForm
            action={resolveDisputeAction}
            hiddenFields={{ disputeId: dispute.id }}
            decisionField="resolution"
            notesField="notes"
            options={RESOLUTION_OPTIONS}
            submitLabel="Submit resolution"
          />
        </div>
      ) : null}
    </article>
  );
}

export default DisputeResolver;
