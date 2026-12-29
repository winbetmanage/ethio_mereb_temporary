"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IconBell } from "@tabler/icons-react";
import { markNotificationsReadAction } from "@/actions/notification.actions";
import { Button } from "@/components/shadcn/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import { toast } from "@/components/shadcn/sonner";
import { formatDateTime } from "@/lib/utils/badges";
import { cn } from "@/lib/utils/cn";
import type { NotificationFeed } from "@/types";

const CHECK_EVERY_MS = 30_000;
/** Sent by a page once it has marked what it shows as read. */
export const NOTIFICATIONS_READ_EVENT = "em:notifications-read";

/** Bell with the number of unread items. Checks for new ones while the page is open. */
export function NotificationBell({ title, emptyText }: { title: string; emptyText: string }) {
  const router = useRouter();
  const [data, setData] = useState<NotificationFeed | null>(null);
  const known = useRef<Set<string> | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      if (!response.ok) return;
      const next = (await response.json()) as NotificationFeed;
      const fresh = known.current ? next.items.filter((item) => item.unread && !known.current!.has(item.id)) : [];
      known.current = new Set([...(known.current ?? []), ...next.items.map((item) => item.id)]);
      setData(next);
      if (fresh.length > 0) {
        toast.success(fresh.length === 1 ? fresh[0]!.title : `${fresh.length} new notifications`);
        router.refresh();
      }
    } catch {
      // Offline for a moment: the next check tries again.
    }
  }, [router]);

  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible") void load();
    };
    check();
    const timer = window.setInterval(check, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", check);
    window.addEventListener(NOTIFICATIONS_READ_EVENT, check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener(NOTIFICATIONS_READ_EVENT, check);
    };
  }, [load]);

  const unread = data?.unread ?? 0;
  const items = data?.items ?? [];

  const markRead = async (ids?: string[]) => {
    try {
      await markNotificationsReadAction(ids);
      await load();
    } catch {
      // Still unread: it can be marked again.
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="relative"
          aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        >
          <IconBell aria-hidden="true" />
          {unread > 0 ? (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[11px] font-bold tabular-nums text-white">
              {unread > 99 ? "99+" : unread}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="max-h-[min(32rem,80vh)] w-96 max-w-[calc(100vw-1.5rem)] overflow-y-auto"
      >
        <p className="px-3 py-2 text-base font-bold text-ink">{title}</p>
        <DropdownMenuSeparator />
        {items.length === 0 ? (
          <p className="px-3 py-4 text-sm text-ink-muted">{emptyText}</p>
        ) : (
          items.map((item) => (
            <DropdownMenuItem key={item.id} asChild onSelect={() => (item.unread ? void markRead([item.id]) : undefined)}>
              <Link href={item.href} className="flex items-start gap-2.5 py-2.5">
                <span
                  className={cn("mt-1.5 size-2 shrink-0 rounded-full", item.unread ? "bg-danger" : "bg-transparent")}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <span className={cn("block break-words text-sm text-ink", item.unread ? "font-bold" : "font-medium")}>
                    {item.unread ? <span className="sr-only">Unread. </span> : null}
                    {item.title}
                  </span>
                  <span className="line-clamp-2 text-sm leading-5 text-ink-muted">{item.body}</span>
                  <span className="mt-0.5 block text-xs text-ink-muted">{formatDateTime(item.createdAt)}</span>
                </span>
              </Link>
            </DropdownMenuItem>
          ))
        )}
        {unread > 0 ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void markRead()} className="justify-center font-semibold text-brand-dark">
              Mark all as read
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
