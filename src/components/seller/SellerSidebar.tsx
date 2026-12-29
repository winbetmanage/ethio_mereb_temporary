"use client";

import { IconExternalLink } from "@tabler/icons-react";
import { DashboardSidebar } from "@/components/dashboard/DashboardSidebar";
import { NotificationBell } from "@/components/dashboard/NotificationBell";
import { DashboardTopbar } from "@/components/dashboard/DashboardTopbar";
import { SELLER_NAV_GROUPS } from "@/config/navigation";

export interface SellerSidebarProps {
  storeName: string;
  email: string;
  sellerId: string;
  approved: boolean;
  toDeliver: number;
}

/** Seller navigation. "Add product" stays locked until the store is approved. */
export function SellerSidebar({ storeName, email, sellerId, approved, toDeliver }: SellerSidebarProps) {
  return (
    <DashboardSidebar
      title="Seller"
      home="/seller-dashboard"
      groups={SELLER_NAV_GROUPS}
      user={{ name: storeName, email }}
      badges={{ "/seller-dashboard/orders": toDeliver }}
      locked={!approved}
      links={approved ? [{ label: "My public store", href: `/seller/${sellerId}`, icon: IconExternalLink }] : []}
    />
  );
}

export function SellerTopbar() {
  return (
    <DashboardTopbar groups={SELLER_NAV_GROUPS}>
      <NotificationBell title="Notifications" emptyText="Sales, refunds and payouts will show here." />
    </DashboardTopbar>
  );
}
