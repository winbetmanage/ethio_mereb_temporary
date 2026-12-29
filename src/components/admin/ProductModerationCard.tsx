"use client";

import Link from "next/link";
import {
  IconBuildingStore,
  IconCalendarClock,
  IconCircleCheck,
  IconExternalLink,
  IconFileText,
  IconHourglass,
  IconListCheck,
  IconMessageReport,
  IconPackage,
  IconRefresh,
  IconWorldPin,
} from "@tabler/icons-react";
import { reviewProductAction } from "@/actions/admin.actions";
import { DecisionForm, type DecisionOption } from "@/components/shared/DecisionForm";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/Badge";
import { Stars } from "@/components/ui/Stars";
import { coverFit } from "@/lib/utils/cover";
import { cn } from "@/lib/utils/cn";
import { formatDate, formatDateTime, formatFileSize, PRODUCT_TYPE_META } from "@/lib/utils/badges";
import { formatETB } from "@/lib/utils/money";
import type { ProductQueueItem } from "@/types";

export interface ProductModerationCardProps {
  product: ProductQueueItem;
}

const DECISION_OPTIONS: DecisionOption[] = [
  {
    value: "APPROVE",
    label: "Approve & publish",
    tone: "primary",
    description: "The listing matches its scope, media and files. It goes live on the storefront immediately.",
    confirm: {
      title: "Approve this listing?",
      description:
        "The product becomes visible on the storefront and buyers can add it to their cart. You can suspend it later from the Reports screen if needed.",
      confirmLabel: "Approve & publish",
      variant: "primary",
    },
  },
  {
    value: "REQUEST_CHANGES",
    label: "Request changes",
    tone: "accent",
    requiresNote: true,
    noteLabel: "What should the seller change?",
    notePlaceholder:
      "Be specific — e.g. the deliverables list does not match the description, the cover image is low quality, or the fixed scope is too vague.",
  },
  {
    value: "REJECT",
    label: "Reject",
    tone: "danger",
    requiresNote: true,
    noteLabel: "Reason for rejection",
    notePlaceholder:
      "Explain why this listing cannot be approved (prohibited content, counterfeit work, misleading claims …).",
    confirm: {
      title: "Reject this listing?",
      description: "The seller will see your notes and can edit and resubmit the product for review.",
      confirmLabel: "Reject listing",
      variant: "danger",
    },
  },
];

/**
 * Full moderation view of one submitted product: gallery, fixed-scope details,
 * files and the approve / request-changes / reject decision form.
 */
export function ProductModerationCard({ product }: ProductModerationCardProps) {
  const typeMeta = PRODUCT_TYPE_META[product.type];
  const requiresScope = product.type !== "DIGITAL_DOWNLOAD";
  const isPending = product.status === "PENDING_REVIEW";
  const [cover, ...gallery] = product.images;

  return (
    <article className="em-card overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-surface-muted/50 px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge kind="product" status={product.status} />
            <Badge tone={typeMeta.tone}>{typeMeta.label}</Badge>
            {product.isResubmission ? (
              <Badge tone="accent">
                <IconRefresh className="size-3" aria-hidden="true" />
                Resubmission
              </Badge>
            ) : null}
          </div>
          <h3 className="mt-2 text-lg font-bold leading-6 text-ink">{product.title}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1">
              <IconBuildingStore className="size-3.5" aria-hidden="true" />
              {product.sellerName}
            </span>
            <span aria-hidden="true">·</span>
            <span>{product.categoryName}</span>
            <span aria-hidden="true">·</span>
            <span>Submitted {product.submittedAt ? formatDateTime(product.submittedAt) : "—"}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-lg font-extrabold tabular-nums tracking-tight text-ink">{formatETB(product.price)}</p>
          <Stars value={product.sellerRatingAvg} showValue className="mt-1 justify-end" />
        </div>
      </div>

      <div className="grid gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* Gallery */}
        <div className="space-y-3">
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={cover}
              alt={product.title}
              className={cn("aspect-[16/10] w-full rounded-2xl border border-line bg-surface-muted", coverFit(cover))}
            />
          ) : (
            <div className="flex aspect-[16/10] w-full items-center justify-center rounded-2xl border border-dashed border-line bg-surface-muted text-xs text-ink-faint">
              No images attached
            </div>
          )}
          {gallery.length > 0 ? (
            <div className="grid grid-cols-4 gap-2">
              {gallery.slice(0, 8).map((url, index) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={`${url}-${index}`}
                  src={url}
                  alt={`${product.title} image ${index + 2}`}
                  className="aspect-[4/3] w-full rounded-xl border border-line bg-surface-muted object-cover"
                />
              ))}
            </div>
          ) : null}

          <div className="rounded-2xl border border-line bg-surface-muted/40 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <IconFileText className="size-4 text-brand" aria-hidden="true" />
              {product.type === "DIGITAL_DOWNLOAD" ? "Private product files" : "Attached files"}
            </p>
            {product.files.length > 0 ? (
              <ul className="mt-2.5 space-y-1.5">
                {product.files.map((file, index) => (
                  <li
                    key={`${file.fileName}-${index}`}
                    className="flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2 text-sm"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-ink">{file.title}</span>
                      <span className="block truncate text-xs text-ink-muted">{file.fileName}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3">
                      <span className="text-xs tabular-nums text-ink-muted">{formatFileSize(file.sizeBytes)}</span>
                      <a
                        href={`/api/downloads/${file.fileId}?inline=1`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="em-link text-sm"
                        aria-label={`Open ${file.title}`}
                      >
                        Open
                      </a>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-xs text-ink-muted">
                {product.type === "DIGITAL_DOWNLOAD"
                  ? "No product files attached — digital downloads require at least one file."
                  : "No extra files attached for this fixed-scope listing."}
              </p>
            )}
          </div>
        </div>

        {/* Details */}
        <div className="space-y-5">
          {product.shortDescription ? (
            <p className="rounded-xl border border-brand/20 bg-brand-light/40 px-3.5 py-3 text-sm leading-6 text-brand-dark">
              {product.shortDescription}
            </p>
          ) : null}

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">Description</p>
            <p className="mt-1.5 whitespace-pre-line text-sm leading-6 text-ink">{product.description}</p>
          </div>

          {requiresScope ? (
            <div className="rounded-2xl border border-line p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                <IconListCheck className="size-4 text-brand" aria-hidden="true" />
                Fixed scope &amp; delivery
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                {product.deliveryDays !== null ? (
                  <div>
                    <dt className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                      <IconHourglass className="size-3.5" aria-hidden="true" />
                      Delivery
                    </dt>
                    <dd className="mt-0.5 font-semibold text-ink">{product.deliveryDays} days</dd>
                  </div>
                ) : null}
                {product.revisionsIncluded !== null ? (
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Revisions</dt>
                    <dd className="mt-0.5 font-semibold text-ink">{product.revisionsIncluded}</dd>
                  </div>
                ) : null}
                {product.websitePages !== null ? (
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Pages</dt>
                    <dd className="mt-0.5 font-semibold text-ink">{product.websitePages}</dd>
                  </div>
                ) : null}
                {product.supportPeriodDays !== null ? (
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Support</dt>
                    <dd className="mt-0.5 font-semibold text-ink">{product.supportPeriodDays} days</dd>
                  </div>
                ) : null}
                {product.preorderReleaseDate ? (
                  <div>
                    <dt className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                      <IconCalendarClock className="size-3.5" aria-hidden="true" />
                      Release date
                    </dt>
                    <dd className="mt-0.5 font-semibold text-ink">{formatDate(product.preorderReleaseDate)}</dd>
                  </div>
                ) : null}
              </dl>

              {product.scopeSummary ? (
                <div className="mt-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Scope summary</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-6 text-ink">{product.scopeSummary}</p>
                </div>
              ) : null}

              {product.deliverables.length > 0 ? (
                <div className="mt-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Deliverables</p>
                  <ul className="mt-1.5 space-y-1 text-sm text-ink">
                    {product.deliverables.map((item, index) => (
                      <li key={`${item}-${index}`} className="flex items-start gap-2">
                        <IconCircleCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {product.websiteFeatures.length > 0 ? (
                <div className="mt-4">
                  <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                    <IconWorldPin className="size-3.5" aria-hidden="true" />
                    Website features
                  </p>
                  <ul className="mt-1.5 space-y-1 text-sm text-ink">
                    {product.websiteFeatures.map((item, index) => (
                      <li key={`${item}-${index}`} className="flex items-start gap-2">
                        <IconPackage className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {product.buyerRequirements ? (
                <div className="mt-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                    Buyer must provide
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-6 text-ink-muted">
                    {product.buyerRequirements}
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}

          {product.reviewNotes ? (
            <div className="rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-3 text-sm text-accent-dark">
              <p className="flex items-center gap-1.5 font-semibold">
                <IconMessageReport className="size-4" aria-hidden="true" />
                Previous reviewer notes
              </p>
              <p className="mt-1 text-xs leading-5">{product.reviewNotes}</p>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
            <span>Seller profile: </span>
            <Link
              href={`/seller/${product.sellerId}`}
              className="em-link inline-flex items-center gap-1"
              target="_blank"
              rel="noopener noreferrer"
            >
              View public storefront
              <IconExternalLink className="size-3.5" aria-hidden="true" />
            </Link>
            {product.reviewedAt ? <span>Last reviewed {formatDateTime(product.reviewedAt)}</span> : null}
          </div>
        </div>
      </div>

      {isPending ? (
        <div className="border-t border-line bg-surface-muted/30 px-5 py-4">
          <DecisionForm
            action={reviewProductAction}
            hiddenFields={{ productId: product.id }}
            options={DECISION_OPTIONS}
            submitLabel="Submit decision"
          />
        </div>
      ) : null}
    </article>
  );
}

export default ProductModerationCard;
