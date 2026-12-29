"use client";

import Link from "next/link";
import { IconShoppingCart } from "@tabler/icons-react";
import { DashboardSidebar } from "@/components/dashboard/DashboardSidebar";
import { DashboardTopbar } from "@/components/dashboard/DashboardTopbar";
import { BUYER_NAV_GROUPS } from "@/config/navigation";

const WEBSITE_LABEL = "Visit website";

export interface BuyerSidebarProps {
  name: string;
  email: string;
  ordersToAct: number;
  cartCount: number;
}

export function BuyerSidebar({ name, email, ordersToAct, cartCount }: BuyerSidebarProps) {
  return (
    <DashboardSidebar
      title="My account"
      home="/account"
      groups={BUYER_NAV_GROUPS}
      user={{ name, email }}
      badges={{ "/orders": ordersToAct, "/cart": cartCount }}
      storefrontLabel={WEBSITE_LABEL}
    />
  );
}

export function BuyerTopbar({ cartCount }: { cartCount: number }) {
  return (
    <DashboardTopbar groups={BUYER_NAV_GROUPS} storefrontLabel={WEBSITE_LABEL}>
      <Link
        href="/cart"
        aria-label={`Cart, ${cartCount} item${cartCount === 1 ? "" : "s"}`}
        className="focus-ring relative flex size-11 items-center justify-center rounded-xl text-ink transition-colors hover:bg-surface-muted"
      >
        <IconShoppingCart className="size-5" aria-hidden="true" />
        {cartCount > 0 ? (
          <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-dark px-1 text-xs font-bold leading-none text-white">
            {cartCount > 9 ? "9+" : cartCount}
          </span>
        ) : null}
      </Link>
    </DashboardTopbar>
  );
}
