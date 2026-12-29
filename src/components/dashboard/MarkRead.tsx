"use client";

import { useEffect } from "react";
import { markNotificationsReadAction } from "@/actions/notification.actions";
import { NOTIFICATIONS_READ_EVENT } from "@/components/dashboard/NotificationBell";

/** Turns the unread mark off for the items shown on this page. */
export function MarkRead({ ids }: { ids: string[] }) {
  const key = ids.join(",");
  useEffect(() => {
    if (!key) return;
    markNotificationsReadAction(key.split(","))
      .then(() => window.dispatchEvent(new Event(NOTIFICATIONS_READ_EVENT)))
      .catch(() => undefined); // still unread, so the next visit tries again
  }, [key]);
  return null;
}
