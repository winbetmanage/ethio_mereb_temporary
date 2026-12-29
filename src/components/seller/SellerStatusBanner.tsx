import { IconAlertOctagon, IconClock } from "@tabler/icons-react";
import { RefreshOnFocus } from "@/components/dashboard/RefreshOnFocus";
import { Button } from "@/components/ui/Button";
import type { SellerStatus } from "@/types";

export interface SellerStatusBannerProps {
  status: SellerStatus;
  rejectionReason: string | null;
  detailsComplete: boolean;
}

/** Tells a seller who can't sell yet why, and what to do about it. */
export function SellerStatusBanner({ status, rejectionReason, detailsComplete }: SellerStatusBannerProps) {
  if (status === "APPROVED") return null;

  if (status === "PENDING") {
    return (
      <div className="mb-6 flex flex-col gap-4 rounded-2xl bg-sun p-5 text-forest sm:flex-row sm:items-center">
        <RefreshOnFocus />
        <IconClock className="size-6 shrink-0" aria-hidden="true" />
        <div className="flex-1">
          <p className="text-base font-bold">Your store is waiting for approval</p>
          <p className="mt-0.5 text-[15px] leading-6">
            {detailsComplete
              ? "An admin is reviewing it. You can look around now and add products as soon as it is approved."
              : "Fill in your store details so an admin can review it. Adding products opens after approval."}
          </p>
        </div>
        {detailsComplete ? null : <Button href="/seller-dashboard/store">Fill in store details</Button>}
      </div>
    );
  }

  const suspended = status === "SUSPENDED";
  return (
    <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-danger/30 bg-danger-soft p-5 text-ink sm:flex-row sm:items-center">
      <IconAlertOctagon className="size-6 shrink-0 text-danger" aria-hidden="true" />
      <div className="flex-1">
        <p className="text-base font-bold">{suspended ? "Your store is suspended" : "Your store was not approved"}</p>
        <p className="mt-0.5 whitespace-pre-line break-words text-[15px] leading-6">
          {suspended
            ? "Buyers can't see your products and you can't add new ones. Contact support to sort this out."
            : `${rejectionReason ? `The admin wrote: “${rejectionReason}” ` : ""}Update your store details to send it for review again.`}
        </p>
      </div>
      <Button href={suspended ? "/contact" : "/seller-dashboard/store"}>
        {suspended ? "Contact support" : "Update store details"}
      </Button>
    </div>
  );
}
