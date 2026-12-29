"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconBuildingStore,
  IconHeart,
  IconLayoutDashboard,
  IconLogout,
  IconMenu2,
  IconSearch,
  IconShoppingCart,
  IconUser,
  IconX,
} from "@tabler/icons-react";
import { ROLE_HOME, STOREFRONT_HEADER_NAV } from "@/config/navigation";
import { cn } from "@/lib/utils/cn";
import { EthiomerebLogo } from "@/components/ui/EthiomerebLogo";
import { Button } from "@/components/ui/Button";
import { logoutAction } from "@/actions/auth.actions";
import type { SessionUser } from "@/types";

export interface StoreNavProps {
  user: SessionUser | null;
  cartCount: number;
}

function isActivePath(pathname: string, href: string): boolean {
  if (href.startsWith("/#")) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Sticky storefront header: brand, primary navigation, catalog search, cart
 * count and account actions. Adapts to the signed-in role.
 */
export function StoreNav({ user, cartCount }: StoreNavProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const cartLabel = cartCount > 9 ? "9+" : String(cartCount);

  return (
    <header className="sticky top-0 z-50 border-b border-line/80 bg-white/90 backdrop-blur-md">
      <div className="em-page flex h-16 items-center gap-3">
        <EthiomerebLogo size="md" />

        <nav aria-label="Primary" className="ml-4 hidden items-center gap-1 lg:flex">
          {STOREFRONT_HEADER_NAV.map((item) => {
            const active = isActivePath(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "focus-ring rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                  active ? "bg-brand-light text-brand-dark" : "text-ink-muted hover:bg-surface-muted hover:text-ink",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <form action="/catalog" method="get" role="search" className="ml-auto hidden min-w-0 flex-1 justify-end md:flex lg:max-w-xs">
          <label htmlFor="storefront-search" className="sr-only">
            Search Ethiomereb
          </label>
          <div className="relative w-full max-w-xs">
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
            <input
              id="storefront-search"
              type="search"
              name="q"
              placeholder="Search products, services…"
              className="em-input h-10 rounded-full pl-9 pr-3 text-sm"
            />
          </div>
        </form>

        <div className={cn("flex items-center gap-1.5", "md:ml-0 ml-auto")}>
          {user?.role === "BUYER" ? (
            <Link
              href="/wishlist"
              aria-label="Wishlist"
              className="focus-ring hidden size-10 items-center justify-center rounded-xl text-ink-muted transition hover:bg-surface-muted hover:text-ink sm:inline-flex"
            >
              <IconHeart className="size-5" aria-hidden="true" />
            </Link>
          ) : null}

          <Link
            href="/cart"
            aria-label={`Cart, ${cartCount} item${cartCount === 1 ? "" : "s"}`}
            className="focus-ring relative inline-flex size-10 items-center justify-center rounded-xl text-ink-muted transition hover:bg-surface-muted hover:text-ink"
          >
            <IconShoppingCart className="size-5" aria-hidden="true" />
            {cartCount > 0 ? (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold leading-none text-white">
                {cartLabel}
              </span>
            ) : null}
          </Link>

          {user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href={ROLE_HOME[user.role]}
                className="focus-ring inline-flex h-10 items-center gap-2 rounded-xl bg-surface-muted px-3 text-sm font-medium text-ink transition hover:bg-brand-light hover:text-brand-dark"
              >
                {user.role === "ADMIN" ? (
                  <IconLayoutDashboard className="size-4" aria-hidden="true" />
                ) : user.role === "SELLER" ? (
                  <IconBuildingStore className="size-4" aria-hidden="true" />
                ) : (
                  <IconUser className="size-4" aria-hidden="true" />
                )}
                <span className="max-w-28 truncate">{user.role === "BUYER" ? "My account" : user.role === "SELLER" ? "Seller dashboard" : "Admin"}</span>
              </Link>
              <form action={logoutAction}>
                <button
                  type="submit"
                  aria-label="Log out"
                  title={`Log out ${user.email}`}
                  className="focus-ring inline-flex size-10 items-center justify-center rounded-xl text-ink-muted transition hover:bg-danger-soft hover:text-danger"
                >
                  <IconLogout className="size-5" aria-hidden="true" />
                </button>
              </form>
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Button href="/login" variant="ghost" size="sm">
                Log in
              </Button>
              <Button href="/register" size="sm">
                Join free
              </Button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-expanded={mobileOpen}
            aria-controls="storefront-mobile-menu"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            className="focus-ring inline-flex size-10 items-center justify-center rounded-xl text-ink transition hover:bg-surface-muted lg:hidden"
          >
            {mobileOpen ? <IconX className="size-5" aria-hidden="true" /> : <IconMenu2 className="size-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div id="storefront-mobile-menu" className="border-t border-line bg-white lg:hidden">
          <div className="em-page space-y-3 py-4">
            <form action="/catalog" method="get" role="search" className="relative md:hidden">
              <IconSearch className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
              <input
                type="search"
                name="q"
                placeholder="Search products, services…"
                aria-label="Search Ethiomereb"
                className="em-input pl-9"
              />
            </form>

            <nav aria-label="Mobile primary" className="grid gap-1">
              {STOREFRONT_HEADER_NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="focus-ring flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink transition hover:bg-surface-muted"
                >
                  <item.icon className="size-4 text-ink-muted" aria-hidden="true" />
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="border-t border-line pt-3">
              {user ? (
                <div className="space-y-2">
                  <p className="px-1 text-xs text-ink-muted">
                    Signed in as <span className="font-semibold text-ink">{user.name}</span>
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <Button href={ROLE_HOME[user.role]} variant="secondary" size="sm">
                      {user.role === "BUYER" ? "My account" : user.role === "SELLER" ? "Dashboard" : "Admin panel"}
                    </Button>
                    <form action={logoutAction}>
                      <Button type="submit" variant="outline" size="sm" fullWidth>
                        Log out
                      </Button>
                    </form>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Button href="/login" variant="outline" size="sm">
                    Log in
                  </Button>
                  <Button href="/register" size="sm">
                    Join free
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}

export default StoreNav;
