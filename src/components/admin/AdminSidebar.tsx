"use client";

import { NotificationBell } from "@/components/dashboard/NotificationBell";
import { DashboardSidebar } from "@/components/dashboard/DashboardSidebar";
import { DashboardTopbar } from "@/components/dashboard/DashboardTopbar";
import { ADMIN_NAV_GROUPS } from "@/config/navigation";
import type { AdminQueueCounts } from "@/types";

export interface AdminSidebarProps {
  user: { name: string; email: string };
  counts: AdminQueueCounts;
}

/** Admin navigation with live counts of the work waiting in each queue. */
export function AdminSidebar({ user, counts }: AdminSidebarProps) {
  return (
    <DashboardSidebar
      title="Admin"
      home="/admin"
      groups={ADMIN_NAV_GROUPS}
      user={user}
      badges={{
        "/admin/payments": counts.payments,
        "/admin/products": counts.products,
        "/admin/sellers": counts.sellers,
        "/admin/disputes": counts.disputes,
        "/admin/reports": counts.reports,
        "/admin/payouts": counts.payouts,
      }}
    />
  );
}

export function AdminTopbar() {
  return (
    <DashboardTopbar groups={ADMIN_NAV_GROUPS}>
      <NotificationBell title="Waiting for you" emptyText="Nothing to check right now." />
    </DashboardTopbar>
  );
}
