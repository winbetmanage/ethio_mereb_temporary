"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconBuildingStore } from "@tabler/icons-react";
import { Button } from "@/components/shadcn/button";
import { SidebarTrigger } from "@/components/shadcn/sidebar";
import { findActiveNavItem, type NavGroup } from "@/config/navigation";

/** Sticky bar above every dashboard page: menu toggle, current section, storefront link. */
export function DashboardTopbar({
  groups,
  storefrontLabel = "View storefront",
  children,
}: {
  groups: NavGroup[];
  storefrontLabel?: string;
  /** Extra controls before the storefront link. */
  children?: ReactNode;
}) {
  const current = findActiveNavItem(usePathname(), groups);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-white px-3 sm:px-5">
      <SidebarTrigger />
      {current ? (
        <p className="flex min-w-0 items-center gap-2 text-base font-semibold text-ink">
          <current.icon className="size-5 shrink-0 text-brand-dark" aria-hidden="true" />
          <span className="truncate">{current.label}</span>
        </p>
      ) : null}
      <div className="ml-auto flex items-center gap-2">
        {children}
        <Button asChild variant="outline" className="px-3 sm:px-5">
          <Link href="/">
            <IconBuildingStore aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">{storefrontLabel}</span>
          </Link>
        </Button>
      </div>
    </header>
  );
}
