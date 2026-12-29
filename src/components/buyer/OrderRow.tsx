import Link from "next/link";
import { IconPackage } from "@tabler/icons-react";
import { RefundRequest } from "@/components/buyer/RefundRequest";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { formatDate, formatDateTime } from "@/lib/utils/badges";
import { BUYER_ORDER_COPY, NEEDS_BUYER_STATUSES } from "@/lib/utils/buyer-orders";
import { cn } from "@/lib/utils/cn";
import { coverFit } from "@/lib/utils/cover";
import { formatETB } from "@/lib/utils/money";
import type { BuyerOrderSummary } from "@/types";

/** One order: what it is, where it stands, and what the customer can do. */
export function OrderRow({ order, contact }: { order: BuyerOrderSummary; contact: string }) {
  const copy = BUYER_ORDER_COPY[order.status];
  const needsBuyer = NEEDS_BUYER_STATUSES.includes(order.status);

  return (
    <li className="em-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
      <div className="flex min-w-0 flex-1 items-start gap-4">
        <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brand-light text-brand-dark">
          {order.previewImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={order.previewImageUrl} alt="" className={cn("size-full", coverFit(order.previewImageUrl))} />
          ) : (
            <IconPackage className="size-6" aria-hidden="true" />
          )}
        </span>
        <div className="min-w-0">
          <Link
            href={`/orders/${order.id}`}
            className="focus-ring line-clamp-2 rounded text-base font-bold text-ink hover:text-brand-dark"
          >
            {order.titleSummary}
          </Link>
          <p className="mt-0.5 text-sm text-ink-muted">
            {formatETB(order.total)} · {formatDate(order.placedAt)}
          </p>
          <Badge tone={copy.tone} className="mt-2 !whitespace-normal">
            {copy.label}
          </Badge>
          <p className="mt-1.5 text-sm leading-5 text-ink-muted">
            {copy.hint}
            {order.status === "DELIVERED" && order.escrowReleaseAt
              ? ` You can ask for a refund until ${formatDateTime(order.escrowReleaseAt)}.`
              : ""}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-2 sm:items-stretch">
        <Button href={`/orders/${order.id}`} variant={needsBuyer ? "primary" : "outline"}>
          {copy.action}
        </Button>
        {order.canAskRefund ? (
          <RefundRequest
            orderId={order.id}
            orderNumber={order.orderNumber}
            total={order.total}
            closesAt={order.escrowReleaseAt}
            contact={contact}
          />
        ) : null}
      </div>
    </li>
  );
}
