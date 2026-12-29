"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { IconLoader2, IconReceiptRefund } from "@tabler/icons-react";
import { requestRefundAction } from "@/actions/buyer-order.actions";
import { FileUploadField } from "@/components/shared/FileUploadField";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { keepValuesOnSubmit, useToastAction } from "@/lib/hooks/useToastAction";
import { DISPUTE_REASON_LABELS } from "@/lib/utils/badges";
import { formatETB } from "@/lib/utils/money";
import type { ActionState } from "@/types";

/** The longest delay a browser timer can hold (about 24 days). */
const MAX_TIMER_MS = 2_147_483_647;

export interface RefundRequestProps {
  orderId: string;
  orderNumber: string;
  total: string;
  /** End of the escrow time. Null while the seller still has to deliver. */
  closesAt: string | null;
  /** Filled in for the buyer; they can change it. */
  contact: string;
  className?: string;
}

/** "Ask for a refund" button and form. It takes itself away when the escrow time is over. */
export function RefundRequest({ orderId, orderNumber, total, closesAt, contact, className }: RefundRequestProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [over, setOver] = useState(false);
  const [state, formAction, pending] = useToastAction(async (prev: ActionState, formData: FormData) => {
    const result = await requestRefundAction(prev, formData);
    if (result?.ok) setOpen(false);
    return result;
  });

  useEffect(() => {
    if (!closesAt) return;
    const left = new Date(closesAt).getTime() - Date.now();
    if (left > MAX_TIMER_MS) return;
    const timer = window.setTimeout(() => {
      setOver(true);
      router.refresh();
    }, Math.max(0, left));
    return () => window.clearTimeout(timer);
  }, [closesAt, router]);

  if (over) return null;

  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const errorFor = (name: string) =>
    errors[name]?.[0] ? (
      <p className="em-field-error" role="alert">
        {errors[name][0]}
      </p>
    ) : null;
  const fieldId = (name: string) => `refund-${name}-${orderId}`;

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)} className={className}>
        <IconReceiptRefund className="size-4" aria-hidden="true" />
        Ask for a refund
      </Button>

      <Modal
        open={open}
        onClose={() => (pending ? undefined : setOpen(false))}
        title="Ask for a refund"
        description={`Order ${orderNumber}, ${formatETB(total)}. We keep the money on hold until an admin decides.`}
        size="lg"
      >
        <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4">
          <input type="hidden" name="orderId" value={orderId} />

          <div>
            <label htmlFor={fieldId("reason")} className="em-label">
              What went wrong?
            </label>
            <select id={fieldId("reason")} name="reason" required defaultValue="" className="em-select">
              <option value="" disabled>
                Choose one
              </option>
              {Object.entries(DISPUTE_REASON_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            {errorFor("reason")}
          </div>

          <div>
            <label htmlFor={fieldId("description")} className="em-label">
              Explain the reason
            </label>
            <textarea
              id={fieldId("description")}
              name="description"
              rows={4}
              required
              minLength={20}
              maxLength={3000}
              placeholder="What did you expect, and what did you get?"
              className="em-textarea"
              aria-invalid={Boolean(errors.description)}
            />
            {errorFor("description") ?? <p className="em-field-hint">At least 20 characters.</p>}
          </div>

          <div>
            <label htmlFor={fieldId("contact")} className="em-label">
              Phone number or email
            </label>
            <input
              id={fieldId("contact")}
              name="contact"
              required
              maxLength={160}
              defaultValue={contact}
              className="em-input"
              aria-invalid={Boolean(errors.contact)}
            />
            {errorFor("contact") ?? (
              <p className="em-field-hint">An admin may contact you here. The seller does not see it.</p>
            )}
          </div>

          <FileUploadField
            purpose="DISPUTE_EVIDENCE"
            name="evidenceFileId"
            label="Photo or file (optional)"
            hint="Something that shows the problem. PDF, image, MP4 or TXT."
          />

          <p className="text-sm leading-6 text-ink-muted">
            You can ask once for each order. The admin&apos;s decision is final.
          </p>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" size="lg" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? <IconLoader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              Send request
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
