"use server";
import { requireAuth } from "@/lib/auth/guards";
import { markNotificationsRead } from "@/server/services/notification.service";
import { markPaymentsSeen, markRefundsSeen } from "@/server/services/payment-manual.service";

/** Mark bell items as read. Without ids, all of them. */
export async function markNotificationsReadAction(ids?: string[]): Promise<void> {
  const session = await requireAuth("/");
  const only = Array.isArray(ids)
    ? ids.filter((id): id is string => typeof id === "string").slice(0, 100)
    : undefined;
  if (session.role === "ADMIN") await Promise.all([markPaymentsSeen(only), markRefundsSeen(only)]);
  else await markNotificationsRead(session.id, only);
}
