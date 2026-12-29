"use client";

import { useEffect, useState } from "react";
import { IconFlag, IconLoader2 } from "@tabler/icons-react";
import { fileReportAction } from "@/actions/buyer-order.actions";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToastAction } from "@/lib/hooks/useToastAction";

export interface ReportProductButtonProps {
  productId: string;
  productTitle: string;
  /** Where to return after login when an anonymous visitor reports. */
  redirectTo?: string;
  className?: string;
}

const REASONS = [
  { value: "COUNTERFEIT_OR_STOLEN", label: "Stolen or counterfeit work" },
  { value: "MISLEADING_DESCRIPTION", label: "Misleading description or scope" },
  { value: "PROHIBITED_CONTENT", label: "Prohibited or inappropriate content" },
  { value: "SPAM_OR_SCAM", label: "Spam or suspected scam" },
  { value: "OTHER", label: "Something else" },
] as const;

/** "Report this listing" link + modal backed by fileReportAction. */
export function ReportProductButton({
  productId,
  productTitle,
  redirectTo,
  className,
}: ReportProductButtonProps) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useToastAction(fileReportAction);

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      setOpen(false);
    }
  }, [state]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="focus-ring inline-flex items-center gap-1.5 rounded-lg px-1 text-xs font-medium text-ink-muted transition hover:text-danger hover:underline"
      >
        <IconFlag className="size-3.5" aria-hidden="true" />
        Report this listing
      </button>

      <Modal
        open={open}
        onClose={() => (pending ? undefined : setOpen(false))}
        title="Report this listing"
        description={`Tell our moderators what is wrong with "${productTitle}". Reports are confidential.`}
        size="md"
      >
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="productId" value={productId} />
          {redirectTo ? <input type="hidden" name="redirectTo" value={redirectTo} /> : null}

          <div>
            <label htmlFor="report-reason" className="em-label">
              Reason
            </label>
            <select id="report-reason" name="reason" required className="em-select" defaultValue="">
              <option value="" disabled>
                Choose a reason
              </option>
              {REASONS.map((reason) => (
                <option key={reason.value} value={reason.value}>
                  {reason.label}
                </option>
              ))}
            </select>
            {state?.fieldErrors?.reason?.[0] ? (
              <p className="em-field-error" role="alert">
                {state.fieldErrors.reason[0]}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="report-details" className="em-label">
              Details
            </label>
            <textarea
              id="report-details"
              name="details"
              rows={4}
              required
              minLength={10}
              maxLength={2000}
              placeholder="Describe the issue — e.g. the files are copied from another creator, or the listing promises something the delivery does not include."
              className="em-textarea"
            />
            {state?.fieldErrors?.details?.[0] ? (
              <p className="em-field-error" role="alert">
                {state.fieldErrors.details[0]}
              </p>
            ) : (
              <p className="em-field-hint">At least 10 characters. Please add links or order numbers if helpful.</p>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={pending}>
              {pending ? <IconLoader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              Submit report
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

export default ReportProductButton;
