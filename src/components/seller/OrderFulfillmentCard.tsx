"use client";

import { startTransition, useEffect, useState, type FormEvent } from "react";
import {
  IconCircleCheck,
  IconDownload,
  IconFileText,
  IconLoader2,
  IconPackageExport,
  IconPaperclip,
  IconX,
} from "@tabler/icons-react";
import { markDeliveredAction } from "@/actions/seller-order.actions";
import { FileUploadField } from "@/components/shared/FileUploadField";
import { Button } from "@/components/ui/Button";
import {
  formatDate,
  formatDateTime,
  formatFileSize,
  PAYMENT_STATUS_META,
} from "@/lib/utils/badges";
import { useToastAction } from "@/lib/hooks/useToastAction";
import { formatETB } from "@/lib/utils/money";
import type { SellerOrderItemView, UploadedFileRef } from "@/types";

export interface OrderFulfillmentCardProps {
  item: SellerOrderItemView;
}

/**
 * One sold line item in the seller's "Orders & delivery" list. Service / website
 * / preorder items can be marked delivered with files and/or a note; digital
 * downloads unlock automatically once payment is confirmed.
 */
export function OrderFulfillmentCard({ item }: OrderFulfillmentCardProps) {
  const [state, formAction, pending] = useToastAction(markDeliveredAction);
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<UploadedFileRef[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      setNote("");
      setFiles([]);
      setLocalError(null);
    }
  }, [state]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (files.length === 0 && note.trim().length === 0) {
      setLocalError("Attach at least one deliverable file or add a delivery note describing what was delivered.");
      return;
    }
    setLocalError(null);
    const formData = new FormData();
    formData.set("orderItemId", item.id);
    formData.set("note", note);
    formData.set("fileIds", JSON.stringify(files.map((file) => file.fileId)));
    startTransition(() => formAction(formData));
  };

  const fieldErrors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const noteError = fieldErrors.note?.[0];

  return (
    <article className="em-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-faint">
            Order {item.orderNumber} · {formatDate(item.paidAt ?? item.createdAt)}
          </p>
          <h3 className="mt-1 text-base font-bold text-ink">{item.productTitle}</h3>
          <p className="mt-0.5 text-sm text-ink-muted">
            Buyer: <span className="font-medium text-ink">{item.buyerName}</span> · Qty {item.quantity}
          </p>
        </div>
        <div className="text-right">
          <p className="text-base font-bold tabular-nums text-ink">{formatETB(item.sellerEarning)}</p>
          <p className="text-xs text-ink-muted">
            Your earning · buyer paid {formatETB(item.lineTotal)}
          </p>
        </div>
      </div>

      <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-muted">
        <div className="flex gap-1">
          <dt>Commission:</dt>
          <dd className="font-medium text-ink">
            {formatETB(item.platformFee)} ({Number((Number(item.commissionRate) * 100).toFixed(2))}%)
          </dd>
        </div>
        <div className="flex gap-1">
          <dt>Paid:</dt>
          <dd className="font-medium text-ink">{formatDateTime(item.paidAt)}</dd>
        </div>
      </dl>

      {item.deliveredAt ? (
        <div className="mt-4 rounded-xl border border-brand/20 bg-brand-light/50 p-3.5">
          <p className="flex items-center gap-2 text-sm font-semibold text-brand-dark">
            <IconCircleCheck className="size-4" aria-hidden="true" />
            Delivered {formatDateTime(item.deliveredAt)}
          </p>
          {item.deliveryNote ? (
            <p className="mt-1.5 whitespace-pre-line text-sm leading-6 text-ink">{item.deliveryNote}</p>
          ) : null}
          {item.deliverables.length > 0 ? (
            <ul className="mt-2.5 space-y-1.5">
              {item.deliverables.map((deliverable) => (
                <li key={deliverable.id} className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <IconFileText className="size-4 shrink-0 text-ink-faint" aria-hidden="true" />
                    <span className="truncate font-medium text-ink">{deliverable.fileName}</span>
                    <span className="shrink-0 text-xs text-ink-faint">{formatFileSize(deliverable.sizeBytes)}</span>
                  </span>
                  <a
                    href={`/api/downloads/${deliverable.fileId}`}
                    className="em-link inline-flex shrink-0 items-center gap-1 text-xs"
                  >
                    <IconDownload className="size-3.5" aria-hidden="true" />
                    Download
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : item.canDeliver ? (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3 rounded-xl border border-line bg-surface-muted/50 p-3.5">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink">
            <IconPackageExport className="size-4 text-brand" aria-hidden="true" />
            Mark as delivered
          </p>
          <p className="text-xs leading-5 text-ink-muted">
            Upload the finished work (files, links, documents) and/or describe what you delivered. After
            delivery the buyer can confirm, or ask for a refund until the escrow time ends.
          </p>

          <div>
            <label htmlFor={`delivery-note-${item.id}`} className="em-label">
              Delivery note
            </label>
            <textarea
              id={`delivery-note-${item.id}`}
              rows={2}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={2000}
              placeholder="Summarise what you delivered, how to access it and anything the buyer should know."
              className="em-textarea"
              aria-invalid={Boolean(noteError || localError)}
            />
            {noteError ? <p className="em-field-error" role="alert">{noteError}</p> : null}
          </div>

          <FileUploadField
            purpose="ORDER_DELIVERABLE"
            label={false}
            compact
            disabled={pending}
            onChange={(file) => {
              if (!file) return;
              setFiles((previous) =>
                previous.some((existing) => existing.fileId === file.fileId) ? previous : [...previous, file],
              );
              setLocalError(null);
            }}
            hint="PDF, ZIP, images, video, Word or text files up to 100 MB each."
          />

          {files.length > 0 ? (
            <ul className="space-y-1.5">
              {files.map((file) => (
                <li key={file.fileId} className="flex items-center gap-2 rounded-lg border border-brand/20 bg-white px-3 py-2 text-sm">
                  <IconPaperclip className="size-4 shrink-0 text-brand" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate font-medium text-ink">{file.fileName}</span>
                  <span className="shrink-0 text-xs text-ink-faint">{formatFileSize(file.sizeBytes)}</span>
                  <button
                    type="button"
                    onClick={() => setFiles((previous) => previous.filter((entry) => entry.fileId !== file.fileId))}
                    aria-label={`Remove ${file.fileName}`}
                    disabled={pending}
                    className="focus-ring rounded-md p-1 text-ink-muted transition hover:bg-danger-soft hover:text-danger"
                  >
                    <IconX className="size-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {fieldErrors.files?.[0] ? <p className="em-field-error" role="alert">{fieldErrors.files[0]}</p> : null}
          {localError ? <p className="em-field-error" role="alert">{localError}</p> : null}
          {state && !state.ok && state.message && !noteError && !fieldErrors.files ? (
            <p className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-xs font-medium text-danger" role="alert">
              {state.message}
            </p>
          ) : null}

          <Button type="submit" size="sm" disabled={pending}>
            {pending ? <IconLoader2 className="size-4 animate-spin" aria-hidden="true" /> : <IconPackageExport className="size-4" aria-hidden="true" />}
            Mark as delivered
          </Button>
        </form>
      ) : (
        <p className="mt-4 rounded-xl border border-line bg-surface-muted/50 px-3.5 py-3 text-xs leading-5 text-ink-muted">
          {item.productType === "DIGITAL_DOWNLOAD"
            ? `Digital download — files unlock for the buyer automatically (payment ${PAYMENT_STATUS_META.APPROVED.label.toLowerCase()}).`
            : item.orderStatus === "DISPUTED"
              ? "This order is under dispute. Delivery is paused until the admin resolves it."
              : "Delivery opens once the buyer's payment is confirmed in escrow."}
        </p>
      )}
    </article>
  );
}

export default OrderFulfillmentCard;
