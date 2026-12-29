import { formatDate, formatDateTime } from "@/lib/utils/badges";
import { formatETB } from "@/lib/utils/money";
import { cn } from "@/lib/utils/cn";
import { Stepper, type StepItem, type StepStatus } from "@/components/ui/Stepper";
import type { DisputeView, EscrowView, OrderStatus } from "@/types";

export interface EscrowTimelineProps {
  status: OrderStatus;
  escrow: EscrowView | null;
  placedAt: string;
  paidAt: string | null;
  deliveredAt: string | null;
  confirmedAt: string | null;
  dispute?: DisputeView | null;
  /** Short everyday wording for the customer; admins see the escrow terms. */
  forBuyer?: boolean;
  className?: string;
}

interface TimelineStep {
  label: string;
  description: string;
  status: StepStatus;
}

function disputeWindowText(releaseDueAt: string | null | undefined): string {
  if (!releaseDueAt) return "Escrow releases when the buyer confirms or the escrow time ends.";
  return `Auto-release eligible after ${formatDateTime(releaseDueAt)} if nobody confirms or asks for a refund.`;
}

/**
 * Five-step escrow lifecycle visualised from the order's real state:
 * placed → payment verified & escrow held → delivered → buyer confirms/window → funds released.
 */
export function EscrowTimeline({
  status,
  escrow,
  placedAt,
  paidAt,
  deliveredAt,
  confirmedAt,
  dispute,
  forBuyer = false,
  className,
}: EscrowTimelineProps) {
  const isCancelled = status === "CANCELLED";
  const isRejected = status === "PAYMENT_REJECTED";
  const awaitingPayment = status === "AWAITING_PAYMENT";
  const underReview = status === "PAYMENT_UNDER_REVIEW";
  const paid = ["PAID_IN_ESCROW", "DELIVERED", "COMPLETED", "DISPUTED", "REFUNDED"].includes(status);
  const delivered = deliveredAt !== null || ["DELIVERED", "COMPLETED", "DISPUTED", "REFUNDED"].includes(status);
  const disputed = status === "DISPUTED";
  const refunded = status === "REFUNDED";
  const completed = status === "COMPLETED";

  const step1: StepItem = {
    label: "Order placed",
    description: formatDate(placedAt),
    status: isCancelled ? "error" : "complete",
  };

  let step2Status: StepStatus = "upcoming";
  if (isRejected) step2Status = "error";
  else if (awaitingPayment) step2Status = "current";
  else if (underReview) step2Status = "current";
  else if (paid) step2Status = "complete";

  const step2: StepItem = {
    label: "Payment verified · Escrow held",
    description: paid
      ? `Held ${escrow ? formatETB(escrow.amount) : ""} on ${formatDate(escrow?.heldAt ?? paidAt)}`
      : isRejected
        ? "Payment proof rejected · submit a new proof"
        : underReview
          ? "Admin is reviewing your proof"
          : "Submit your payment proof to start escrow",
    status: step2Status,
  };

  let step3Status: StepStatus = "upcoming";
  if (delivered) step3Status = "complete";
  else if (paid && !disputed && !refunded) step3Status = "current";

  const step3: StepItem = {
    label: "Delivered",
    description: delivered
      ? deliveredAt
        ? formatDate(deliveredAt)
        : "Delivered"
      : "Seller delivers the service / website / preorder",
    status: step3Status,
  };

  let step4Status: StepStatus = "upcoming";
  if (disputed) step4Status = "error";
  else if (completed || refunded) step4Status = "complete";
  else if (delivered) step4Status = "current";

  const step4: StepItem = {
    label: disputed ? "Refund requested" : "Buyer confirms / escrow time ends",
    description: disputed
      ? "Escrow is on hold until an admin decides"
      : confirmedAt
        ? `Confirmed ${formatDate(confirmedAt)}`
        : delivered
          ? disputeWindowText(escrow?.releaseDueAt)
          : "Starts once everything is delivered",
    status: step4Status,
  };

  let step5Status: StepStatus = "upcoming";
  if (completed) step5Status = "complete";
  else if (refunded) step5Status = "complete";
  else if (disputed) step5Status = "upcoming";

  const step5: StepItem = {
    label: refunded ? "Refunded to buyer" : "Escrow released to seller",
    description: completed
      ? `Released ${formatDate(escrow?.releasedAt ?? confirmedAt)}`
      : refunded
        ? `Refunded ${formatDate(escrow?.refundedAt)}`
        : disputed
          ? "Depends on the admin's resolution"
          : "Seller gets paid once escrow releases",
    status: step5Status,
  };

  const steps: StepItem[] = isCancelled
    ? [
        { ...step1, description: `${formatDate(placedAt)} · cancelled` },
        { label: "Cancelled", description: "This order was cancelled before payment was confirmed.", status: "error" },
      ]
    : [step1, step2, step3, step4, step5];

  if (forBuyer && !isCancelled) {
    const plain: Pick<StepItem, "label" | "description">[] = [
      { label: "Ordered", description: formatDate(placedAt) },
      {
        label: "Payment",
        description: paid
          ? "Confirmed"
          : isRejected
            ? "Not accepted"
            : underReview
              ? "We are checking it"
              : "Waiting for you",
      },
      { label: "Delivery", description: delivered ? (deliveredAt ? formatDate(deliveredAt) : "") : "Not yet" },
      {
        label: disputed ? "Refund requested" : "You confirm",
        description: disputed ? "An admin decides" : confirmedAt ? formatDate(confirmedAt) : "",
      },
      {
        label: refunded ? "Refunded" : "Seller is paid",
        description: completed
          ? formatDate(escrow?.releasedAt ?? confirmedAt)
          : refunded
            ? formatDate(escrow?.refundedAt)
            : "",
      },
    ];
    plain.forEach((copy, index) => Object.assign(steps[index], copy));
  }

  return (
    <div className={cn("space-y-4", className)}>
      <Stepper steps={steps} ariaLabel="Escrow timeline" />

      {disputed && dispute ? (
        <div className="rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger">
          <p className="font-semibold">Refund requested on {formatDate(dispute.createdAt)}</p>
          <p className="mt-1 text-sm leading-6">
            The money is on hold. An admin looks at both sides, then refunds the buyer or pays the seller.
          </p>
        </div>
      ) : null}

      {refunded ? (
        <div className="rounded-xl border border-line bg-surface-muted px-4 py-3 text-sm text-ink-muted">
          This order was refunded{escrow?.refundedAt ? ` on ${formatDate(escrow.refundedAt)}` : ""}. Digital downloads
          for this order are no longer available.
        </div>
      ) : null}
    </div>
  );
}

export default EscrowTimeline;
