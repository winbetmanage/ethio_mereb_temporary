"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconBuildingStore,
  IconKey,
  IconLock,
  IconLogout,
  IconSelector,
  type TablerIcon,
} from "@tabler/icons-react";
import { logoutAction } from "@/actions/auth.actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/shadcn/sidebar";
import { findActiveNavItem, type NavGroup } from "@/config/navigation";

export interface DashboardSidebarProps {
  /** Shown under the logo, e.g. "Admin". */
  title: string;
  home: string;
  groups: NavGroup[];
  user: { name: string; email: string };
  /** Work waiting, by link. */
  badges?: Record<string, number>;
  /** Show items that need approval as locked. */
  locked?: boolean;
  /** Extra links for the account menu. */
  links?: { label: string; href: string; icon: TablerIcon }[];
  storefrontLabel?: string;
}

/** The sidebar every dashboard shares; each role supplies its links and counts. */
export function DashboardSidebar({
  title,
  home,
  groups,
  user,
  badges = {},
  locked = false,
  links = [],
  storefrontLabel = "View storefront",
}: DashboardSidebarProps) {
  const activeItem = findActiveNavItem(usePathname(), groups);
  const { setOpenMobile } = useSidebar();

  return (
    <Sidebar label={`${title} menu`}>
      <SidebarHeader>
        <Link
          href={home}
          onClick={() => setOpenMobile(false)}
          className="flex items-center gap-3 overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white">
            <Image src="/images/logo-mark.png" alt="" width={26} height={32} priority />
          </span>
          <span className="whitespace-nowrap group-data-[state=collapsed]/sidebar:sr-only">
            <span className="block text-[17px] font-extrabold leading-tight">Ethiomereb</span>
            <span className="block text-[13px] text-white/70">{title}</span>
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <nav aria-label={title} className="flex flex-col gap-5">
          {groups.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarMenu>
                {group.items.map((item) => {
                  const active = item === activeItem;
                  const count = badges[item.href] ?? 0;
                  if (locked && item.needsApproval) {
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          type="button"
                          aria-disabled="true"
                          tooltip={`${item.label} (opens after approval)`}
                          title="Opens after an admin approves your store"
                          className="cursor-not-allowed text-white/60 hover:bg-transparent hover:text-white/60"
                        >
                          <item.icon aria-hidden="true" />
                          <span className="truncate group-data-[state=collapsed]/sidebar:sr-only">{item.label}</span>
                          <IconLock className="ml-auto !size-4 group-data-[state=collapsed]/sidebar:hidden" aria-hidden="true" />
                          <span className="sr-only">Opens after an admin approves your store</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  }
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={count > 0 ? `${item.label} (${count} waiting)` : item.label}
                      >
                        <Link
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          onClick={() => setOpenMobile(false)}
                        >
                          <item.icon aria-hidden="true" />
                          <span className="truncate group-data-[state=collapsed]/sidebar:sr-only">{item.label}</span>
                          {count > 0 ? (
                            <SidebarMenuBadge>
                              {count > 99 ? "99+" : count}
                              <span className="sr-only"> waiting</span>
                            </SidebarMenuBadge>
                          ) : null}
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>

      <SidebarFooter>
        <DropdownMenu>
          <DropdownMenuTrigger className="flex w-full items-center gap-3 overflow-hidden rounded-xl p-1 text-left transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold font-bold text-forest">
              {user.name.charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1 group-data-[state=collapsed]/sidebar:sr-only">
              <span className="block truncate text-[15px] font-semibold">{user.name}</span>
              <span className="block truncate text-[13px] text-white/70">{user.email}</span>
            </span>
            <IconSelector
              className="size-4 shrink-0 text-white/70 group-data-[state=collapsed]/sidebar:hidden"
              aria-hidden="true"
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start">
            <DropdownMenuItem asChild>
              <Link href="/">
                <IconBuildingStore aria-hidden="true" />
                {storefrontLabel}
              </Link>
            </DropdownMenuItem>
            {links.map((link) => (
              <DropdownMenuItem key={link.href} asChild>
                <Link href={link.href}>
                  <link.icon aria-hidden="true" />
                  {link.label}
                </Link>
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem asChild>
              <Link href="/account/password">
                <IconKey aria-hidden="true" />
                Change password
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-danger focus:bg-danger-soft" onSelect={() => void logoutAction()}>
              <IconLogout aria-hidden="true" />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
