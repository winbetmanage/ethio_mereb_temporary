import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  IconAlertCircle,
  IconArrowLeft,
  IconCircleCheck,
  IconClock,
  IconDownload,
  IconFileText,
  IconFlag,
  IconMail,
  IconPackage,
  IconPhone,
  IconScale,
  IconShieldCheck,
  IconSnowflake,
  IconWallet,
} from "@tabler/icons-react";
import { releaseEscrowAction } from "@/actions/admin.actions";
import { EscrowTimeline } from "@/components/buyer/EscrowTimeline";
import { DecisionForm } from "@/components/shared/DecisionForm";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { requireRole } from "@/lib/auth/guards";
import {
  DISPUTE_REASON_LABELS,
  formatDate,
  formatDateTime,
  formatFileSize,
  ORDER_EVENT_META,
  PRODUCT_TYPE_META,
  type Tone,
} from "@/lib/utils/badges";
import { cn } from "@/lib/utils/cn";
import { addMoney, formatETB, toMoneyString } from "@/lib/utils/money";
import { getAdminOrderDetail } from "@/server/queries/admin.queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order detail",
  description: "Inspect an Ethiomereb order, its payments, deliveries, escrow and refunds.",
};

const EVENT_DOT: Record<Tone, string> = {
  brand: "bg-brand",
  success: "bg-brand",
  warning: "bg-accent",
  danger: "bg-danger",
  info: "bg-sky-500",
  neutral: "bg-ink-faint",
  accent: "bg-accent",
  gold: "bg-gold",
};

interface AdminOrderDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminOrderDetailPage({ params }: AdminOrderDetailPageProps) {
  await requireRole("ADMIN", "/admin/orders");
  const { id } = await params;
  const order = await getAdminOrderDetail(id);
  if (!order) notFound();

  const releaseDueAt = order.escrow?.releaseDueAt ?? order.escrowReleaseAt ?? null;
  const discount = Number(order.discountTotal);
  const hasOpenDispute =
    order.dispute?.status === "OPEN" || order.dispute?.status === "UNDER_REVIEW";
  const escrowHeld = order.escrow?.status === "HELD";

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
        <Link href="/admin/orders" className="hover:text-brand-dark">
          Orders &amp; escrow
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-mono font-medium text-ink">{order.orderNumber}</span>
      </nav>

      {/* Header */}
      <section className="em-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
                Order <span className="font-mono text-lg text-brand-dark sm:text-xl">{order.orderNumber}</span>
              </h1>
              <StatusBadge kind="order" status={order.status} />
              {order.releaseEligible ? (
                <Badge tone="accent">
                  <IconClock className="size-3" aria-hidden="true" />
                  Release eligible
                </Badge>
              ) : null}
            </div>
            <p className="mt-1.5 text-sm text-ink-muted">
              Placed {formatDateTime(order.placedAt)}
              {order.paidAt ? ` · Paid ${formatDateTime(order.paidAt)}` : ""}
              {order.deliveredAt ? ` · Delivered ${formatDateTime(order.deliveredAt)}` : ""}
              {order.confirmedAt ? ` · Confirmed ${formatDateTime(order.confirmedAt)}` : ""}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
              Order total
            </p>
            <p className="text-2xl font-extrabold tabular-nums tracking-tight text-ink">
              {formatETB(order.total)}
            </p>
          </div>
        </div>

        <div className="mt-5 border-t border-line pt-5">
          <EscrowTimeline
            status={order.status}
            escrow={order.escrow}
            placedAt={order.placedAt}
            paidAt={order.paidAt}
            deliveredAt={order.deliveredAt}
            confirmedAt={order.confirmedAt}
            dispute={order.dispute}
          />
        </div>
      </section>

      {/* Escrow release / status actions */}
      {order.releaseEligible ? (
        <section className="rounded-2xl border border-accent/40 bg-accent-soft/70 p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-accent-dark shadow-sm">
                <IconScale className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-bold text-ink">Escrow is eligible for release</h2>
                <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">
                  The escrow time for this order has ended and the buyer neither confirmed nor asked for a refund (delivery was{" "}
                  {formatDate(order.deliveredAt)}, release due {formatDateTime(releaseDueAt)}). Releasing
                  now moves {formatETB(order.escrow?.amount ?? order.total)} to the seller&apos;s
                  available balance (less commission) and marks the order completed.
                </p>
              </div>
            </div>
            <div className="w-full shrink-0 lg:w-72">
              <DecisionForm
                action={releaseEscrowAction}
                hiddenFields={{ orderId: order.id }}
                submitLabel="Release escrow now"
                options={[
                  {
                    value: "release",
                    label: "Release escrow",
                    tone: "primary",
                    description: `Releases ${formatETB(order.total)} to the seller(s). This cannot be undone.`,
                    confirm: {
                      title: "Release escrow to the seller?",
                      description: `The escrow time has ended. ${formatETB(
                        order.escrow?.amount ?? order.total,
                      )} will be released from escrow, platform fees recorded and the order marked COMPLETED.`,
                      confirmLabel: "Release escrow now",
                      variant: "primary",
                    },
                  },
                ]}
                compact
              />
            </div>
          </div>
        </section>
      ) : order.status === "DELIVERED" && escrowHeld && !hasOpenDispute ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-white px-4 py-3.5 text-xs leading-5 text-ink-muted shadow-card">
          <IconClock className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden="true" />
          <p>
            <strong className="font-semibold text-ink">Escrow release scheduled.</strong> The buyer
            has until {formatDateTime(releaseDueAt)} to confirm delivery or ask for a refund. After that
            the escrow becomes eligible for automatic release. Escrow can also be released earlier
            if the buyer confirms delivery.
          </p>
        </div>
      ) : hasOpenDispute ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3.5 text-sm text-danger sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <IconSnowflake className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-bold">The buyer asked for a refund</p>
              <p className="mt-0.5 text-xs leading-5">
                Decide the request to refund the buyer or release escrow to
                the seller. Escrow cannot be released until then.
              </p>
            </div>
          </div>
          <Button href="/admin/disputes" size="sm" variant="danger">
            See the request
          </Button>
        </div>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Left column */}
        <div className="space-y-6">
          {/* Items */}
          <section className="em-card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                <IconPackage className="size-4 text-brand" aria-hidden="true" />
                Items
              </h2>
              <span className="text-xs text-ink-muted">
                {order.items.length} item{order.items.length === 1 ? "" : "s"}
              </span>
            </div>
            <ul className="divide-y divide-line">
              {order.items.map((item) => {
                const typeMeta = PRODUCT_TYPE_META[item.productType];
                const commissionPercent = Number((Number(item.commissionRate) * 100).toFixed(2));
                return (
                  <li key={item.id} className="space-y-3 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge kind="productType" status={item.productType} dot={false} />
                          {item.deliveredAt ? (
                            <Badge tone="success">
                              <IconCircleCheck className="size-3" aria-hidden="true" />
                              Delivered {formatDateTime(item.deliveredAt)}
                            </Badge>
                          ) : (
                            <Badge tone="warning">
                              <IconClock className="size-3" aria-hidden="true" />
                              Not delivered
                            </Badge>
                          )}
                          {item.review ? (
                            <Badge tone="gold">Reviewed {item.review.rating}/5</Badge>
                          ) : null}
                        </div>
                        <Link
                          href={`/product/${item.productSlug}`}
                          className="focus-ring mt-2 block rounded text-base font-bold text-ink hover:text-brand-dark"
                        >
                          {item.title}
                        </Link>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          Seller:{" "}
                          <Link
                            href={`/seller/${item.sellerId}`}
                            className="font-medium text-brand-dark hover:underline"
                          >
                            {item.sellerName}
                          </Link>{" "}
                          · Qty {item.quantity} × {formatETB(item.unitPrice)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-base font-extrabold tabular-nums text-ink">
                          {formatETB(item.lineTotal)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-ink-muted">
                          Commission {commissionPercent}% · {formatETB(item.platformFee)}
                        </p>
                        <p className="text-[11px] font-semibold text-brand-dark">
                          Seller earns {formatETB(item.sellerEarning)}
                        </p>
                      </div>
                    </div>

                    {item.deliveryNote ? (
                      <div className="rounded-xl border border-line bg-surface-muted/60 px-3.5 py-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                          Delivery note
                        </p>
                        <p className="mt-1 whitespace-pre-line text-sm leading-6 text-ink">
                          {item.deliveryNote}
                        </p>
                      </div>
                    ) : null}

                    {item.deliverables.length > 0 ? (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                          Submitted deliverables ({item.deliverables.length})
                        </p>
                        <ul className="mt-2 space-y-1.5">
                          {item.deliverables.map((deliverable) => (
                            <li
                              key={deliverable.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2"
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <IconFileText className="size-4 shrink-0 text-brand" aria-hidden="true" />
                                <span className="min-w-0">
                                  <span className="block truncate text-xs font-semibold text-ink">
                                    {deliverable.fileName}
                                  </span>
                                  <span className="block text-[11px] text-ink-faint">
                                    {formatFileSize(deliverable.sizeBytes)} ·{" "}
                                    {formatDateTime(deliverable.createdAt)}
                                    {deliverable.note ? ` · ${deliverable.note}` : ""}
                                  </span>
                                </span>
                              </span>
                              <a
                                href={`/api/downloads/${deliverable.fileId}`}
                                className="focus-ring inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:border-brand/40 hover:text-brand-dark"
                              >
                                <IconDownload className="size-3" aria-hidden="true" />
                                Download
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    {item.productType === "DIGITAL_DOWNLOAD" && item.downloadFiles.length > 0 ? (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                          Product files accessible to the buyer ({item.downloadFiles.length})
                        </p>
                        <ul className="mt-2 flex flex-wrap gap-1.5">
                          {item.downloadFiles.map((file) => (
                            <li key={file.fileId}>
                              <a
                                href={`/api/downloads/${file.fileId}`}
                                className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1.5 text-[11px] font-medium text-ink-muted transition hover:border-brand/40 hover:text-brand-dark"
                              >
                                <IconFileText className="size-3" aria-hidden="true" />
                                {file.fileName}
                                <span className="text-ink-faint">v{file.version}</span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    {item.productType !== "DIGITAL_DOWNLOAD" &&
                    !item.deliveryNote &&
                    item.deliverables.length === 0 ? (
                      <p className="rounded-xl border border-line bg-surface-muted/60 px-3.5 py-2.5 text-xs text-ink-muted">
                        {typeMeta.label} — the seller has not submitted a delivery yet.
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Dispute */}
          {order.dispute ? (
            <section
              className={cn(
                "em-card overflow-hidden",
                hasOpenDispute ? "border-danger/30" : undefined,
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
                <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                  <IconFlag className="size-4 text-danger" aria-hidden="true" />
                  Refund request
                </h2>
                <StatusBadge kind="dispute" status={order.dispute.status} />
              </div>
              <div className="space-y-3 p-5 text-sm">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                    Reason
                  </p>
                  <p className="mt-0.5 font-semibold text-ink">
                    {DISPUTE_REASON_LABELS[order.dispute.reason]}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                    Buyer&apos;s description
                  </p>
                  <p className="mt-1 whitespace-pre-line leading-6 text-ink-muted">
                    {order.dispute.description}
                  </p>
                </div>
                {order.dispute.evidenceFileId ? (
                  <a
                    href={`/api/downloads/${order.dispute.evidenceFileId}?inline=1`}
                    target="_blank"
                    rel="noreferrer"
                    className="em-link inline-flex items-center gap-1.5 text-sm"
                  >
                    <IconFileText className="size-4" aria-hidden="true" />
                    {order.dispute.evidenceFileName ?? "View attached evidence"}
                  </a>
                ) : null}
                <p className="text-xs text-ink-faint">
                  Opened by {order.dispute.raisedByName} on {formatDateTime(order.dispute.createdAt)}
                </p>
                {order.dispute.resolutionNotes ? (
                  <div className="rounded-xl border border-line bg-surface-muted/60 px-3.5 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                      Resolution notes
                    </p>
                    <p className="mt-1 whitespace-pre-line leading-6 text-ink">
                      {order.dispute.resolutionNotes}
                    </p>
                    {order.dispute.resolvedAt ? (
                      <p className="mt-2 text-[11px] text-ink-faint">
                        Resolved {formatDateTime(order.dispute.resolvedAt)}
                      </p>
                    ) : null}
                  </div>
                ) : null}
                {hasOpenDispute ? (
                  <Button href="/admin/disputes" variant="danger" size="sm">
                    Decide this request
                  </Button>
                ) : null}
              </div>
            </section>
          ) : null}

          {/* Payments */}
          <section className="em-card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                <IconWallet className="size-4 text-brand" aria-hidden="true" />
                Payments
              </h2>
              <span className="text-xs text-ink-muted">
                {order.payments.length} attempt{order.payments.length === 1 ? "" : "s"}
              </span>
            </div>
            {order.payments.length === 0 ? (
              <p className="px-5 py-5 text-xs text-ink-muted">
                No payment proof has been submitted for this order yet.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {order.payments.map((payment) => (
                  <li key={payment.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">
                        Attempt #{payment.attemptNumber} · {payment.provider} ·{" "}
                        <span className="tabular-nums">{formatETB(payment.amount)}</span>
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        Reference:{" "}
                        <span className="break-all font-mono text-[11px] text-ink">
                          {payment.transactionRef ?? "screenshot only"}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-ink-faint">
                        Submitted {formatDateTime(payment.createdAt)}
                        {payment.paidAt ? ` · Paid ${formatDateTime(payment.paidAt)}` : ""}
                        {payment.reviewedAt ? ` · Reviewed ${formatDateTime(payment.reviewedAt)}` : ""}
                      </p>
                      {payment.payerName || payment.payerPhone ? (
                        <p className="mt-0.5 text-[11px] text-ink-faint">
                          Payer: {[payment.payerName, payment.payerPhone].filter(Boolean).join(" · ")}
                        </p>
                      ) : null}
                      {payment.rejectionReason ? (
                        <p className="mt-2 rounded-lg bg-danger-soft px-2.5 py-2 text-xs leading-5 text-danger">
                          <strong className="font-semibold">Rejected: </strong>
                          {payment.rejectionReason}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-col items-start gap-2 sm:items-end">
                      <StatusBadge kind="payment" status={payment.status} />
                      {payment.receiptFileId ? (
                        <a
                          href={`/api/downloads/${payment.receiptFileId}?inline=1`}
                          target="_blank"
                          rel="noreferrer"
                          className="em-link inline-flex items-center gap-1 text-xs"
                        >
                          <IconFileText className="size-3.5" aria-hidden="true" />
                          View screenshot
                        </a>
                      ) : null}
                      {payment.status === "PENDING" ? (
                        <Link href="/admin/payments" className="em-link text-xs">
                          Review in payment queue
                        </Link>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Timeline */}
          {order.events.length > 0 ? (
            <section className="em-card overflow-hidden">
              <div className="border-b border-line px-5 py-4">
                <h2 className="text-sm font-bold text-ink">Order timeline</h2>
              </div>
              <ol className="px-5 py-2">
                {order.events.map((event, index) => {
                  const meta = ORDER_EVENT_META[event.type];
                  return (
                    <li key={event.id} className="relative flex gap-3.5 py-3">
                      {index < order.events.length - 1 ? (
                        <span
                          className="absolute left-[5px] top-6 h-[calc(100%-12px)] w-px bg-line"
                          aria-hidden="true"
                        />
                      ) : null}
                      <span
                        className={cn(
                          "relative mt-1.5 size-2.5 shrink-0 rounded-full ring-4 ring-white",
                          EVENT_DOT[meta?.tone ?? "neutral"],
                        )}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-ink">{meta?.label ?? event.type}</p>
                        <p className="mt-0.5 text-xs leading-5 text-ink-muted">{event.message}</p>
                        <p className="mt-0.5 text-[11px] text-ink-faint">
                          {formatDateTime(event.createdAt)}
                          {event.actorName ? ` · ${event.actorName}` : ""}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          ) : null}
        </div>

        {/* Right column */}
        <aside className="space-y-4 lg:sticky lg:top-24">
          {/* Buyer */}
          <section className="em-card overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <h2 className="text-sm font-bold text-ink">Buyer</h2>
            </div>
            <dl className="space-y-3 px-5 py-4 text-sm">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                  Name
                </dt>
                <dd className="mt-0.5 font-semibold text-ink">{order.buyer.name}</dd>
              </div>
              <div className="flex items-start gap-2">
                <IconMail className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="sr-only">Email</dt>
                  <dd className="break-all text-xs font-medium text-ink">{order.buyer.email}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <IconPhone className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="sr-only">Phone</dt>
                  <dd className="text-xs font-medium text-ink">
                    {order.buyer.phone ?? order.buyerPhone ?? "No phone on file"}
                  </dd>
                </div>
              </div>
              {order.buyerNote ? (
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                    Note for the seller
                  </dt>
                  <dd className="mt-1 whitespace-pre-line rounded-lg bg-surface-muted/60 px-2.5 py-2 text-xs leading-5 text-ink">
                    {order.buyerNote}
                  </dd>
                </div>
              ) : null}
              <div className="border-t border-line pt-3">
                <Link
                  href={`/admin/users?q=${encodeURIComponent(order.buyer.email)}`}
                  className="em-link text-xs"
                >
                  Find buyer account
                </Link>
              </div>
            </dl>
          </section>

          {/* Sellers */}
          <section className="em-card overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <h2 className="text-sm font-bold text-ink">Sellers on this order</h2>
            </div>
            <ul className="divide-y divide-line">
              {order.sellers.map((seller) => (
                <li key={seller.id} className="px-5 py-3.5">
                  <Link
                    href={`/seller/${seller.id}`}
                    className="em-link text-sm font-semibold"
                  >
                    {seller.storeName}
                  </Link>
                  <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <dt className="text-ink-faint">Escrow pending</dt>
                      <dd className="mt-0.5 font-semibold tabular-nums text-ink">
                        {formatETB(seller.escrowPending)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-faint">Available</dt>
                      <dd className="mt-0.5 font-semibold tabular-nums text-brand-dark">
                        {formatETB(seller.available)}
                      </dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
          </section>

          {/* Money summary */}
          <section className="em-card overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <h2 className="text-sm font-bold text-ink">Money summary</h2>
            </div>
            <div className="space-y-2.5 px-5 py-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-ink-muted">Subtotal</span>
                <span className="font-semibold tabular-nums text-ink">{formatETB(order.subtotal)}</span>
              </div>
              {discount > 0 ? (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-ink-muted">Discount</span>
                  <span className="font-semibold tabular-nums text-brand-dark">
                    −{formatETB(order.discountTotal)}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
                <span className="font-bold text-ink">Buyer paid</span>
                <span className="text-base font-extrabold tabular-nums text-ink">
                  {formatETB(order.total)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-ink-muted">Platform commission</span>
                <span className="font-semibold tabular-nums text-ink">
                  {formatETB(toMoneyString(addMoney(...order.items.map((item) => item.platformFee))))}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-ink-muted">Seller earnings</span>
                <span className="font-semibold tabular-nums text-ink">
                  {formatETB(toMoneyString(addMoney(...order.items.map((item) => item.sellerEarning))))}
                </span>
              </div>
              <p className="border-t border-line pt-3 text-[11px] leading-5 text-ink-faint">
                Uses the commission that applied when the order was placed.
              </p>
            </div>
          </section>

          {/* Escrow details */}
          <section className="em-card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                <IconShieldCheck className="size-4 text-brand" aria-hidden="true" />
                Escrow record
              </h2>
              {order.escrow ? <StatusBadge kind="escrow" status={order.escrow.status} /> : null}
            </div>
            <div className="px-5 py-4 text-xs leading-5 text-ink-muted">
              {order.escrow ? (
                <dl className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <dt>Amount</dt>
                    <dd className="font-bold tabular-nums text-ink">{formatETB(order.escrow.amount)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt>Held since</dt>
                    <dd className="font-medium text-ink">{formatDateTime(order.escrow.heldAt)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt>Release due</dt>
                    <dd className="font-medium text-ink">{formatDateTime(order.escrow.releaseDueAt)}</dd>
                  </div>
                  {order.escrow.releasedAt ? (
                    <div className="flex items-center justify-between gap-3">
                      <dt>Released</dt>
                      <dd className="font-medium text-ink">{formatDateTime(order.escrow.releasedAt)}</dd>
                    </div>
                  ) : null}
                  {order.escrow.refundedAt ? (
                    <div className="flex items-center justify-between gap-3">
                      <dt>Refunded</dt>
                      <dd className="font-medium text-ink">{formatDateTime(order.escrow.refundedAt)}</dd>
                    </div>
                  ) : null}
                  {order.escrow.freezeReason ? (
                    <div className="rounded-lg bg-danger-soft px-2.5 py-2 text-danger">
                      <span className="font-semibold">Frozen: </span>
                      {order.escrow.freezeReason}
                    </div>
                  ) : null}
                </dl>
              ) : (
                <p>
                  No escrow exists yet. Funds enter escrow only after an admin approves the buyer&apos;s
                  payment proof.
                </p>
              )}
              {order.escrow?.status === "HELD" && !order.releaseEligible && order.status !== "DELIVERED" ? (
                <p className="mt-3 flex items-start gap-2 rounded-lg border border-line bg-surface-muted/60 px-2.5 py-2 text-[11px]">
                  <IconAlertCircle className="mt-0.5 size-3.5 shrink-0 text-ink-faint" aria-hidden="true" />
                  <span>
                    Escrow can only be released after the whole order is delivered and the
                    escrow time ends, or when the
                    buyer confirms delivery.
                  </span>
                </p>
              ) : null}
            </div>
          </section>

          <Link
            href="/admin/orders"
            className="focus-ring inline-flex items-center gap-1.5 rounded-lg px-1 text-sm font-semibold text-brand-dark transition hover:gap-2"
          >
            <IconArrowLeft className="size-4" aria-hidden="true" />
            Back to all orders
          </Link>
        </aside>
      </div>
    </div>
  );
}
