import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  IconAlertCircle,
  IconArrowLeft,
  IconArrowRight,
  IconBook,
  IconChevronDown,
  IconCircleCheck,
  IconClock,
  IconDownload,
  IconFileText,
  IconFlag,
  IconMessageStar,
  IconPackage,
  IconShieldCheck,
  IconShieldExclamation,
  IconWallet,
} from "@tabler/icons-react";
import { confirmDeliveryAction } from "@/actions/buyer-order.actions";
import { RefundRequest } from "@/components/buyer/RefundRequest";
import { EscrowTimeline } from "@/components/buyer/EscrowTimeline";
import { ManualPaymentForm } from "@/components/buyer/ManualPaymentForm";
import { NoPaymentAccounts } from "@/components/buyer/NoPaymentAccounts";
import { ReviewForm } from "@/components/buyer/ReviewForm";
import { DecisionForm } from "@/components/shared/DecisionForm";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Stars } from "@/components/ui/Stars";
import { requireRole } from "@/lib/auth/guards";
import {
  canReadInline,
  DISPUTE_REASON_LABELS,
  formatDate,
  formatDateTime,
  formatFileSize,
  ORDER_EVENT_META,
  PRODUCT_TYPE_META,
  type Tone,
} from "@/lib/utils/badges";
import { BUYER_ORDER_COPY } from "@/lib/utils/buyer-orders";
import { firstParam, type SearchParamsRecord } from "@/lib/utils/catalog";
import { cn } from "@/lib/utils/cn";
import { formatETB } from "@/lib/utils/money";
import {
  FUNDED_ORDER_STATUSES,
  getBuyerContact, getBuyerOrderDetail,
} from "@/server/queries/buyer.queries";
import { releaseDueEscrows } from "@/server/services/escrow.service";
import { getMarketplaceRules, listVisiblePaymentAccounts } from "@/server/services/settings.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order details",
  description: "Track payment verification, escrow, delivery and downloads for your order.",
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

interface OrderDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParamsRecord>;
}

export default async function BuyerOrderDetailPage({ params, searchParams }: OrderDetailPageProps) {
  const session = await requireRole("BUYER", "/orders");
  const [{ id }, raw] = await Promise.all([params, searchParams]);

  await releaseDueEscrows({ buyerId: session.id });
  const [order, contact, accounts, rules] = await Promise.all([
    getBuyerOrderDetail(session.id, id),
    getBuyerContact(session.id),
    listVisiblePaymentAccounts(),
    getMarketplaceRules(),
  ]);
  if (!order) notFound();

  const placed = firstParam(raw.placed) === "1";
  const isFunded = FUNDED_ORDER_STATUSES.includes(order.status);
  const latestRejected = order.payments.find((payment) => payment.status === "REJECTED");
  const releaseDueAt = order.escrowReleaseAt ?? order.escrow?.releaseDueAt ?? null;
  const showActions = order.permissions.canConfirmDelivery || order.permissions.canOpenDispute;
  const showReviewArea = order.status === "COMPLETED";
  const discount = Number(order.discountTotal);
  const copy = BUYER_ORDER_COPY[order.status];

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
        <Link href="/orders" className="hover:text-brand-dark">
          My orders
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-mono font-medium text-ink">{order.orderNumber}</span>
      </nav>

      {/* Placed banner */}
      {placed ? (
        <div className="flex items-start gap-3 rounded-2xl border border-brand/25 bg-brand-light/70 px-4 py-3.5 text-sm text-brand-dark">
          <IconCircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">Thank you! We got your order</p>
            <p className="mt-0.5 text-xs leading-5">
              We are checking your payment now. You will see the result on this page.
            </p>
          </div>
        </div>
      ) : null}

      {/* Rejected alert */}
      {order.status === "PAYMENT_REJECTED" ? (
        <div className="flex items-start gap-3 rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3.5 text-sm text-danger">
          <IconAlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">We could not accept your payment</p>
            <p className="mt-0.5 text-xs leading-5">
              {latestRejected?.rejectionReason
                ? `Reason: ${latestRejected.rejectionReason}`
                : "Check the transaction ID and the amount, then try again below."}
            </p>
            <p className="mt-1 text-xs leading-5">
              Your order is still open. Try again below and we will check it.
            </p>
          </div>
        </div>
      ) : null}

      {/* Header */}
      <section className="em-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
                Order{" "}
                <span className="font-mono text-lg font-bold text-brand-dark sm:text-xl">
                  {order.orderNumber}
                </span>
              </h1>
              <Badge tone={copy.tone}>{copy.label}</Badge>
            </div>
            <p className="mt-2 text-base font-medium text-ink">{copy.hint}</p>
            <p className="mt-1.5 text-sm text-ink-muted">
              Placed {formatDateTime(order.placedAt)}
              {order.paidAt ? ` · Paid ${formatDateTime(order.paidAt)}` : ""}
              {order.deliveredAt ? ` · Delivered ${formatDateTime(order.deliveredAt)}` : ""}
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
            forBuyer
          />
        </div>
      </section>

      {/* Confirm delivery / dispute actions */}
      {showActions ? (
        <section className="rounded-2xl border border-brand/25 bg-brand-light/40 p-5">
          <div className="flex flex-wrap items-start gap-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-dark shadow-sm">
              <IconShieldCheck className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <h3 className="text-base font-bold text-ink">
                  {order.permissions.canConfirmDelivery
                    ? "Did you get your order?"
                    : "Is something wrong?"}
                </h3>
                <p className="mt-1 text-sm leading-6 text-ink-muted">
                  {order.permissions.canConfirmDelivery
                    ? `Open your files or delivery below and check them. If something is wrong, you can ask for a refund${
                        releaseDueAt ? ` until ${formatDateTime(releaseDueAt)}` : ""
                      }.`
                    : "You can ask for a refund while we hold your money. An admin decides."}
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                {order.permissions.canConfirmDelivery ? (
                  <div className="w-full sm:max-w-md">
                    <DecisionForm
                      action={confirmDeliveryAction}
                      hiddenFields={{ orderId: order.id }}
                      submitLabel="Yes, I received it"
                      options={[
                        {
                          value: "confirm",
                          label: "Yes, I received it",
                          tone: "primary",
                          description: `We then pay the seller ${formatETB(
                            order.escrow?.amount ?? order.total,
                          )}. This can't be undone.`,
                          confirm: {
                            title: "Did you receive everything?",
                            description: `We will pay the seller ${formatETB(
                              order.escrow?.amount ?? order.total,
                            )} and finish this order. You can't get this money back afterwards.`,
                            confirmLabel: "Yes, I received it",
                            variant: "primary",
                          },
                        },
                      ]}
                      compact={false}
                    />
                  </div>
                ) : null}

                {order.permissions.canOpenDispute ? (
                  <RefundRequest
                    orderId={order.id}
                    orderNumber={order.orderNumber}
                    total={order.escrow?.amount ?? order.total}
                    closesAt={releaseDueAt}
                    contact={contact}
                  />
                ) : null}
              </div>

            </div>
          </div>
        </section>
      ) : null}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Left column */}
        <div className="space-y-6">
          {/* Payment proof form when payment is still needed */}
          {order.permissions.canSubmitPayment ? (
            <section className="em-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-muted/40 px-5 py-4">
                <div>
                  <h3 className="text-base font-bold text-ink">
                    {order.status === "PAYMENT_REJECTED"
                      ? "Pay again"
                      : "Complete your payment"}
                  </h3>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Send the exact total, then give us the transaction ID or a screenshot.
                  </p>
                </div>
                <Badge tone="accent">
                  <IconClock className="size-3" aria-hidden="true" />
                  Waiting for your payment
                </Badge>
              </div>
              {latestRejected?.rejectionReason && order.status === "PAYMENT_REJECTED" ? (
                <div className="border-b border-danger/20 bg-danger-soft px-5 py-3 text-xs leading-5 text-danger">
                  <strong className="font-semibold">Previous attempt rejected: </strong>
                  {latestRejected.rejectionReason}
                </div>
              ) : null}
              <div className="p-5 sm:p-6">
                {accounts.length > 0 ? (
                  <ManualPaymentForm mode="resubmit" accounts={accounts} amount={order.total} orderId={order.id} />
                ) : (
                  <NoPaymentAccounts />
                )}
              </div>
            </section>
          ) : null}

          {/* Items */}
          <section className="em-card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4">
              <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                <IconPackage className="size-4 text-brand" aria-hidden="true" />
                Items in this order
              </h3>
              <span className="text-xs text-ink-muted">
                {order.items.length} item{order.items.length === 1 ? "" : "s"}
              </span>
            </div>

            <ul className="divide-y divide-line">
              {order.items.map((item) => {
                const typeMeta = PRODUCT_TYPE_META[item.productType];
                const isDigital = item.productType === "DIGITAL_DOWNLOAD";
                return (
                  <li key={item.id} className="space-y-4 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone={typeMeta.tone}>{typeMeta.label}</Badge>
                          {item.deliveredAt ? (
                            <Badge tone="success">
                              <IconCircleCheck className="size-3" aria-hidden="true" />
                              Delivered {formatDate(item.deliveredAt)}
                            </Badge>
                          ) : isFunded ? (
                            <Badge tone="info">
                              <IconClock className="size-3" aria-hidden="true" />
                              Awaiting delivery
                            </Badge>
                          ) : null}
                        </div>
                        <Link
                          href={`/product/${item.productSlug}`}
                          className="focus-ring mt-2 block rounded text-base font-bold text-ink hover:text-brand-dark"
                        >
                          {item.title}
                        </Link>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          Sold by{" "}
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
                      </div>
                    </div>

                    {/* Digital downloads */}
                    {isDigital ? (
                      item.downloadFiles.length > 0 ? (
                        <div className="rounded-2xl border border-brand/20 bg-brand-light/40 p-4">
                          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand-dark">
                            <IconDownload className="size-3.5" aria-hidden="true" />
                            Your files are ready
                          </p>
                          <ul className="mt-3 space-y-2">
                            {item.downloadFiles.map((file) => (
                              <li
                                key={file.fileId}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-3.5 py-3"
                              >
                                <span className="flex min-w-0 items-center gap-2.5">
                                  <IconFileText className="size-4 shrink-0 text-brand" aria-hidden="true" />
                                  <span className="min-w-0">
                                    <span className="block truncate text-sm font-semibold text-ink">
                                      {file.title}
                                    </span>
                                    <span className="block truncate text-xs text-ink-faint">
                                      {file.fileName} · {formatFileSize(file.sizeBytes)}
                                      {file.version > 1 ? ` · v${file.version}` : ""}
                                    </span>
                                  </span>
                                </span>
                                <span className="flex gap-2">
                                {canReadInline(file.mimeType) ? (
                                  <a
                                    href={`/api/downloads/${file.fileId}?inline=1`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="focus-ring inline-flex h-11 items-center gap-1.5 rounded-lg border border-line bg-white px-4 text-sm font-semibold text-ink transition hover:border-brand/40 hover:text-brand-dark"
                                  >
                                    <IconBook className="size-4" aria-hidden="true" />
                                    Read
                                  </a>
                                ) : null}
                                <a
                                  href={`/api/downloads/${file.fileId}`}
                                  className="focus-ring inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark"
                                >
                                  <IconDownload className="size-4" aria-hidden="true" />
                                  Download
                                </a>
                                </span>
                              </li>
                            ))}
                          </ul>
                          <p className="mt-3 text-[11px] leading-5 text-brand-dark/80">
                            Files are private to your account. Downloads are logged — please
                            don&apos;t share these links.
                          </p>
                        </div>
                      ) : (
                        <div className="flex items-start gap-2.5 rounded-xl border border-line bg-surface-muted/60 px-3.5 py-3 text-xs leading-5 text-ink-muted">
                          <IconClock className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden="true" />
                          <span>
                            {isFunded
                              ? "No downloadable files are attached to this product yet. Contact the seller or support if this persists."
                              : "You can download your files as soon as we confirm your payment."}
                          </span>
                        </div>
                      )
                    ) : (
                      /* Service / website / preorder deliverables */
                      <div className="space-y-3">
                        {item.deliveryNote ? (
                          <div className="rounded-xl border border-line bg-surface-muted/60 px-3.5 py-3">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                              Seller&apos;s delivery note
                            </p>
                            <p className="mt-1 whitespace-pre-line text-sm leading-6 text-ink">
                              {item.deliveryNote}
                            </p>
                          </div>
                        ) : null}

                        {item.deliverables.length > 0 ? (
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                              Deliverables
                            </p>
                            <ul className="mt-2 space-y-2">
                              {item.deliverables.map((deliverable) => (
                                <li
                                  key={deliverable.id}
                                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-3.5 py-3"
                                >
                                  <span className="flex min-w-0 items-center gap-2.5">
                                    <IconFileText
                                      className="size-4 shrink-0 text-brand"
                                      aria-hidden="true"
                                    />
                                    <span className="min-w-0">
                                      <span className="block truncate text-sm font-semibold text-ink">
                                        {deliverable.fileName}
                                      </span>
                                      <span className="block text-xs text-ink-faint">
                                        {formatFileSize(deliverable.sizeBytes)} ·{" "}
                                        {formatDateTime(deliverable.createdAt)}
                                      </span>
                                      {deliverable.note ? (
                                        <span className="mt-0.5 block text-xs text-ink-muted">
                                          {deliverable.note}
                                        </span>
                                      ) : null}
                                    </span>
                                  </span>
                                  <a
                                    href={`/api/downloads/${deliverable.fileId}`}
                                    className="focus-ring inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-white px-3.5 text-sm font-semibold text-ink transition hover:border-brand/40 hover:text-brand-dark"
                                  >
                                    <IconDownload className="size-4" aria-hidden="true" />
                                    Download
                                  </a>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : !item.deliveryNote ? (
                          <div className="flex items-start gap-2.5 rounded-xl border border-line bg-surface-muted/60 px-3.5 py-3 text-xs leading-5 text-ink-muted">
                            <IconClock className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden="true" />
                            <span>
                              {isFunded
                                ? `${item.sellerName} will deliver this item here. You'll be able to download the deliverables and confirm delivery once everything is ready.`
                                : "The seller starts work once we confirm your payment."}
                            </span>
                          </div>
                        ) : null}

                        {item.productType === "SERVICE_PACK" ||
                        item.productType === "WEBSITE_PACK" ||
                        item.productType === "PREORDER" ? (
                          <p className="text-[11px] leading-5 text-ink-faint">
                            Fixed-scope item — deliverables should match the listing. If they
                            don&apos;t, ask for a refund before you confirm.
                          </p>
                        ) : null}
                      </div>
                    )}

                    {/* Existing review */}
                    {showReviewArea && item.review ? (
                      <div className="rounded-2xl border border-line bg-white p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-faint">
                            <IconMessageStar className="size-3.5" aria-hidden="true" />
                            Your review
                          </p>
                          <Stars value={item.review.rating} size="sm" />
                        </div>
                        {item.review.title ? (
                          <p className="mt-2 text-sm font-bold text-ink">{item.review.title}</p>
                        ) : null}
                        {item.review.comment ? (
                          <p className="mt-1 whitespace-pre-line text-sm leading-6 text-ink-muted">
                            {item.review.comment}
                          </p>
                        ) : null}
                        <p className="mt-2 text-[11px] text-ink-faint">
                          Submitted {formatDate(item.review.createdAt)}
                        </p>
                      </div>
                    ) : null}

                    {/* Review form */}
                    {showReviewArea && item.review === null ? (
                      <div>
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-faint">
                          Rate and review this purchase
                        </p>
                        <ReviewForm
                          orderId={order.id}
                          orderItemId={item.id}
                          productTitle={item.title}
                        />
                      </div>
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
                order.dispute.status === "OPEN" || order.dispute.status === "UNDER_REVIEW"
                  ? "border-danger/30"
                  : undefined,
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                  <IconFlag className="size-4 text-danger" aria-hidden="true" />
                  Refund request
                </h3>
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
                    What you wrote
                  </p>
                  <p className="mt-1 whitespace-pre-line leading-6 text-ink-muted">
                    {order.dispute.description}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                    Your contact
                  </p>
                  <p className="mt-0.5 break-words text-ink">{order.dispute.contact}</p>
                </div>
                {order.dispute.evidenceFileId ? (
                  <a
                    href={`/api/downloads/${order.dispute.evidenceFileId}?inline=1`}
                    target="_blank"
                    rel="noreferrer"
                    className="em-link inline-flex items-center gap-1.5 text-sm"
                  >
                    <IconFileText className="size-4" aria-hidden="true" />
                    {order.dispute.evidenceFileName ?? "See your file"}
                  </a>
                ) : null}
                <p className="text-xs text-ink-faint">
                  Sent {formatDateTime(order.dispute.createdAt)}
                </p>
                {order.dispute.resolutionNotes ? (
                  <div className="rounded-xl border border-line bg-surface-muted/60 px-3.5 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                      Admin decision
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
                ) : (
                  <div className="flex items-start gap-2.5 rounded-xl border border-danger/20 bg-danger-soft px-3.5 py-3 text-xs leading-5 text-danger">
                    <IconShieldExclamation className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>
                      Your money is on hold until an admin decides. You&apos;ll see the decision here.
                    </span>
                  </div>
                )}
              </div>
            </section>
          ) : null}

          {/* Payment history */}
          {order.payments.length > 0 ? (
            <details className="em-card group overflow-hidden">
              <summary className="group-open:border-b cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-center justify-between gap-2 border-line px-5 py-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                  <IconWallet className="size-4 text-brand" aria-hidden="true" />
                  Payment history
                </h3>
                <IconChevronDown className="size-5 text-ink-muted transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <ul className="divide-y divide-line">
                {order.payments.map((payment) => (
                  <li key={payment.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">
                        Attempt #{payment.attemptNumber} · {payment.provider} ·{" "}
                        <span className="tabular-nums">{formatETB(payment.amount)}</span>
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        Reference{" "}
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
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}

          {/* Event timeline */}
          {order.events.length > 0 ? (
            <details className="em-card group overflow-hidden">
              <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-center justify-between gap-2 px-5 py-4">
                <h3 className="text-sm font-bold text-ink">Order history</h3>
                <IconChevronDown className="size-5 text-ink-muted transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <ol className="space-y-0 px-5 py-2">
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
                        <p className="text-sm font-semibold text-ink">
                          {meta?.label ?? event.type}
                        </p>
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
            </details>
          ) : null}
        </div>

        {/* Right column */}
        <aside className="space-y-4 xl:sticky xl:top-20">
          {/* Summary */}
          <section className="em-card overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <h3 className="text-sm font-bold text-ink">Payment summary</h3>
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
              <div className="flex items-center justify-between gap-3">
                <span className="text-ink-muted">Extra fees</span>
                <span className="font-semibold text-brand-dark">None</span>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
                <span className="text-base font-bold text-ink">Total</span>
                <span className="text-lg font-extrabold tabular-nums text-ink">
                  {formatETB(order.total)}
                </span>
              </div>
              <dl className="space-y-2 border-t border-line pt-3 text-xs">
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-ink-muted">Payment method</dt>
                  <dd className="text-right font-medium text-ink">
                    {(order.payments.find((payment) => payment.status === "APPROVED") ?? order.payments[0])?.provider ??
                      "Not submitted yet"}
                  </dd>
                </div>
                {order.buyerPhone ? (
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-ink-muted">Contact phone</dt>
                    <dd className="text-right font-medium text-ink">{order.buyerPhone}</dd>
                  </div>
                ) : null}
                {order.buyerNote ? (
                  <div>
                    <dt className="text-ink-muted">Note for the seller</dt>
                    <dd className="mt-1 whitespace-pre-line rounded-lg bg-surface-muted/60 px-2.5 py-2 text-ink">
                      {order.buyerNote}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>
          </section>

          {/* Escrow details */}
          <section className="em-card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4">
              <h3 className="text-sm font-bold text-ink">Your money</h3>
              {order.escrow ? <StatusBadge kind="escrow" status={order.escrow.status} /> : null}
            </div>
            <div className="space-y-3 px-5 py-4 text-xs leading-5 text-ink-muted">
              {order.escrow ? (
                <dl className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <dt>Amount held</dt>
                    <dd className="font-bold tabular-nums text-ink">{formatETB(order.escrow.amount)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt>Held since</dt>
                    <dd className="font-medium text-ink">{formatDate(order.escrow.heldAt)}</dd>
                  </div>
                  {order.escrow.releaseDueAt ? (
                    <div className="flex items-center justify-between gap-3">
                      <dt>Confirm by</dt>
                      <dd className="font-medium text-ink">{formatDateTime(order.escrow.releaseDueAt)}</dd>
                    </div>
                  ) : null}
                  {order.escrow.releasedAt ? (
                    <div className="flex items-center justify-between gap-3">
                      <dt>Seller paid</dt>
                      <dd className="font-medium text-ink">{formatDate(order.escrow.releasedAt)}</dd>
                    </div>
                  ) : null}
                  {order.escrow.refundedAt ? (
                    <div className="flex items-center justify-between gap-3">
                      <dt>Refunded</dt>
                      <dd className="font-medium text-ink">{formatDate(order.escrow.refundedAt)}</dd>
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
                  Once we confirm your payment, {rules.brand.name} holds the money until you
                  say you received your order.
                </p>
              )}
              <p className="border-t border-line pt-3">
                We pay the seller when you confirm. If you don&apos;t confirm or ask for a refund, the
                seller is paid {rules.escrow.holdText} after delivery.
              </p>
            </div>
          </section>

          {/* Help links */}
          <section className="rounded-2xl border border-line bg-white p-4 text-xs leading-5 text-ink-muted shadow-card">
            <p className="font-semibold text-ink">Need help with this order?</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
              <Link href="/help#orders" className="em-link inline-flex items-center gap-1">
                Order FAQ
                <IconArrowRight className="size-3" aria-hidden="true" />
              </Link>
              <Link href="/legal/refund" className="em-link inline-flex items-center gap-1">
                Refund policy
                <IconArrowRight className="size-3" aria-hidden="true" />
              </Link>
              <Link href="/contact" className="em-link inline-flex items-center gap-1">
                Contact support
                <IconArrowRight className="size-3" aria-hidden="true" />
              </Link>
            </div>
          </section>

          <Link
            href="/orders"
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
