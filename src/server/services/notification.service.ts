/** Messages in the dashboard bell. */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface NotificationInput {
  userId: string;
  title: string;
  body: string;
  /** Page that shows more about it. */
  href: string;
}

/** Write a message in the transaction of the event it is about, so neither exists without the other. */
export async function notify(tx: Prisma.TransactionClient, input: NotificationInput): Promise<void> {
  await tx.notification.createMany({
    data: { ...input, title: input.title.slice(0, 160), body: input.body.slice(0, 400) },
  });
}

/** Without ids, every message of this user. */
export async function markNotificationsRead(userId: string, ids?: string[]): Promise<void> {
  await prisma.notification.updateMany({
    where: { userId, readAt: null, ...(ids ? { id: { in: ids } } : {}) },
    data: { readAt: new Date() },
  });
}
