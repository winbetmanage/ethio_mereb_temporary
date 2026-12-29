/**
 * Escrow domain service — the money heart of Ethiomereb.
 *
 * Lifecycle of an order's funds:
 *   holdFunds()          payment approved by admin  → Escrow HELD, seller pending += earnings
 *                          (digital items unlock immediately)
 *   markOrderItemDelivered() seller delivers        → item.deliveredAt set
 *                          last item delivered      → order DELIVERED, releaseDueAt = now + escrow hours
 *   confirmDeliveryByBuyer() buyer confirms         → releaseEscrow(BUYER_CONFIRMED)
 *   processDueEscrowReleases() escrow time ended    → releaseEscrow(AUTO_DUE)
 *                          (runs whenever a dashboard that shows the money is opened)
 *   adminReleaseEscrow() admin after window         → releaseEscrow(ADMIN_MANUAL)
 *   refundEscrow()       dispute/admin refund       → Escrow REFUNDED, seller pending reversed
 *
 * Every balance change writes a SellerLedgerEntry snapshot in the same transaction.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { formatDuration } from "@/lib/utils/duration";
import { formatETB, toDecimal, toMoneyString } from "@/lib/utils/money";
import { DomainError, type EscrowReleaseMode, type EscrowStatus } from "@/types";
import {
  AUDIT_ACTIONS,
  recordOrderEvent,
  writeAuditLog,
  type AuditActor,
} from "./audit.service";
import { notify } from "./notification.service";
import { readSettings } from "./settings.service";

const HOUR_MS = 60 * 60 * 1000;

const RELEASE_REASON: Record<EscrowReleaseMode, string> = {
  BUYER_CONFIRMED: "The buyer confirmed the order.",
  AUTO_DUE: "The escrow time ended.",
  ADMIN_MANUAL: "An admin released it.",
  DISPUTE_RESOLUTION: "An admin turned down the refund request.",
};

function itemTitles(items: { titleSnapshot: string }[]): string {
  const [first, ...rest] = items;
  return `${first?.titleSnapshot.slice(0, 120) ?? "Your product"}${rest.length > 0 ? ` and ${rest.length} more` : ""}`;
}

/** When escrow may be released: delivery time + the hours admins set. Fixed once the order is delivered. */
async function startEscrowClock(
  tx: Prisma.TransactionClient,
  deliveredAt: Date,
): Promise<{ releaseDueAt: Date; holdText: string }> {
  const { holdHours } = await readSettings(tx);
  return {
    releaseDueAt: new Date(deliveredAt.getTime() + holdHours * HOUR_MS),
    holdText: formatDuration(holdHours),
  };
}

/**
 * Take the escrow for one decision. The update only matches while the status is
 * still `from`, so a confirmation, a refund request and the automatic release
 * arriving together can never pay or refund the same money twice.
 */
export async function claimEscrow(
  tx: Prisma.TransactionClient,
  escrowId: string,
  from: EscrowStatus,
  data: Prisma.EscrowUncheckedUpdateManyInput,
): Promise<void> {
  const { count } = await tx.escrow.updateMany({ where: { id: escrowId, status: from }, data });
  if (count === 0) {
    throw new DomainError("CONFLICT", "This order was just updated. Refresh the page and try again.");
  }
}

/** Group order items by seller id, preserving order. */
function groupItemsBySeller<T extends { sellerId: string }>(items: T[]): Map<string, T[]> {
  const grouped = new Map<string, T[]>();
  for (const item of items) {
    const list = grouped.get(item.sellerId);
    if (list) list.push(item);
    else grouped.set(item.sellerId, [item]);
  }
  return grouped;
}

// ---------------------------------------------------------------------------
// 1. Hold funds (called by payment-manual.service inside the approval tx)
// ---------------------------------------------------------------------------

export interface HoldFundsResult {
  escrowId: string;
  orderDelivered: boolean;
  releaseDueAt: Date | null;
}

/**
 * Move a paid order into escrow.
 * Preconditions (guaranteed by the payment approval transaction):
 *   - order.status === "PAID_IN_ESCROW", order.paidAt is set
 *   - no Escrow row exists for the order yet
 */
export async function holdFunds(
  tx: Prisma.TransactionClient,
  input: { orderId: string; actor: AuditActor },
): Promise<HoldFundsResult> {
  const order = await tx.order.findUnique({
    where: { id: input.orderId },
    include: { items: true, escrow: true },
  });

  if (!order) throw new DomainError("NOT_FOUND", "Order not found.");
  if (order.escrow) throw new DomainError("CONFLICT", "Escrow already exists for this order.");
  if (order.status !== "PAID_IN_ESCROW" || !order.paidAt) {
    throw new DomainError("INVALID_STATE", "Only a paid order can be moved into escrow.");
  }

  const now = new Date();

  const escrow = await tx.escrow.create({
    data: {
      orderId: order.id,
      amount: order.total,
      currency: order.currency,
      status: "HELD",
      heldAt: now,
    },
    select: { id: true },
  });

  // Hold each seller's earnings in their pending (escrow) balance.
  for (const [sellerId, items] of groupItemsBySeller(order.items)) {
    const sellerTotal = items.reduce(
      (sum, item) => sum.plus(toDecimal(item.sellerEarning)),
      toDecimal(0),
    );

    const updated = await tx.sellerProfile.update({
      where: { id: sellerId },
      data: { escrowPendingBalance: { increment: toMoneyString(sellerTotal) } },
      select: { userId: true, escrowPendingBalance: true, availableBalance: true },
    });
    const toDeliver = items.some((item) => item.productTypeSnapshot !== "DIGITAL_DOWNLOAD");
    await notify(tx, {
      userId: updated.userId,
      title: `New sale: ${formatETB(sellerTotal)} is in escrow`,
      body: `${itemTitles(items)}, order ${order.orderNumber}. ${toDeliver ? "Deliver it so the escrow time can start." : "The buyer has the files now."}`,
      href: toDeliver ? "/seller-dashboard/orders" : "/seller-dashboard/escrow",
    });

    // Balances did not change in this transaction before this update, so the
    // pre-hold pending balance is simply the new balance minus what we just added.
    let runningPending = toDecimal(updated.escrowPendingBalance).minus(sellerTotal);
    const available = toDecimal(updated.availableBalance);

    for (const item of items) {
      const earning = toDecimal(item.sellerEarning);
      runningPending = runningPending.plus(earning);
      await tx.sellerLedgerEntry.createMany({
        data: {
          sellerId,
          type: "ESCROW_HOLD",
          amount: toMoneyString(earning),
          pendingAfter: toMoneyString(runningPending),
          availableAfter: toMoneyString(available),
          orderId: order.id,
          orderItemId: item.id,
          note: `Order ${order.orderNumber} paid — earnings held in escrow`,
        },
      });
    }
  }

  // Digital downloads unlock the moment funds are confirmed in escrow.
  await tx.orderItem.updateMany({
    where: { orderId: order.id, productTypeSnapshot: "DIGITAL_DOWNLOAD", deliveredAt: null },
    data: { deliveredAt: now },
  });

  // Paid sales count towards catalog popularity.
  for (const item of order.items) {
    await tx.product.updateMany({
      where: { id: item.productId },
      data: { salesCount: { increment: 1 } },
    });
  }

  const undeliveredCount = await tx.orderItem.count({
    where: { orderId: order.id, deliveredAt: null },
  });

  let releaseDueAt: Date | null = null;
  const orderDelivered = undeliveredCount === 0;

  if (orderDelivered) {
    // Every item was a digital download — delivery is complete immediately and the
    // escrow clock starts now.
    const clock = await startEscrowClock(tx, now);
    releaseDueAt = clock.releaseDueAt;
    await tx.escrow.updateMany({
      where: { id: escrow.id },
      data: { releaseDueAt },
    });
    await tx.order.updateMany({
      where: { id: order.id },
      data: {
        status: "DELIVERED",
        deliveredAt: now,
        escrowReleaseAt: releaseDueAt,
      },
    });
    await recordOrderEvent(tx, {
      orderId: order.id,
      type: "ORDER_DELIVERED",
      message: `Payment confirmed. Your files are ready to download. We hold the money for ${clock.holdText} in case something is wrong.`,
      actorId: input.actor.id ?? null,
    });
  }
  // Service / website / preorder orders stay PAID_IN_ESCROW until the seller
  // marks every item delivered (see markOrderItemDelivered).

  await writeAuditLog(
    {
      actor: input.actor,
      action: AUDIT_ACTIONS.escrowHeld,
      entityType: "Escrow",
      entityId: escrow.id,
      summary: `ETB ${toMoneyString(order.total)} held in escrow for order ${order.orderNumber}`,
      metadata: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        escrowId: escrow.id,
        amount: toMoneyString(order.total),
        platformFeeTotal: toMoneyString(order.platformFeeTotal),
        sellerEarningTotal: toMoneyString(order.sellerEarningTotal),
        orderDelivered,
        releaseDueAt: releaseDueAt ? releaseDueAt.toISOString() : null,
      },
    },
    tx,
  );

  return { escrowId: escrow.id, orderDelivered, releaseDueAt };
}

// ---------------------------------------------------------------------------
// 2. Release escrow (buyer confirm / auto due / admin manual / dispute resolution)
// ---------------------------------------------------------------------------

export interface ReleaseEscrowInput {
  orderId: string;
  /** null actor = automated system action (AUTO_DUE). */
  actor: AuditActor;
  mode: EscrowReleaseMode;
  notes?: string;
}

export interface ReleaseEscrowResult {
  orderNumber: string;
  /** Total seller earnings moved from pending to available. */
  releasedAmount: string;
  sellerCount: number;
}

/**
 * Release held (or frozen, via dispute resolution) escrow to sellers.
 * Eligibility is enforced here — callers cannot bypass the escrow time
 * unless the buyer confirms or an admin resolves a dispute in the seller's favour.
 */
export async function releaseEscrow(
  tx: Prisma.TransactionClient,
  input: ReleaseEscrowInput,
): Promise<ReleaseEscrowResult> {
  const order = await tx.order.findUnique({
    where: { id: input.orderId },
    include: { items: true, escrow: true, dispute: true },
  });

  if (!order || !order.escrow) throw new DomainError("NOT_FOUND", "Escrow not found for this order.");
  const escrow = order.escrow;
  const now = new Date();

  if (input.mode === "DISPUTE_RESOLUTION") {
    if (order.status !== "DISPUTED" || escrow.status !== "FROZEN") {
      throw new DomainError("INVALID_STATE", "Only frozen escrow on a disputed order can be released by dispute resolution.");
    }
  } else {
    if (order.status !== "DELIVERED") {
      throw new DomainError("INVALID_STATE", "Escrow can only be released after the whole order has been delivered.");
    }
    if (escrow.status !== "HELD") {
      throw new DomainError("INVALID_STATE", "Escrow is not in a releasable state.");
    }
    if (order.dispute) {
      throw new DomainError("INVALID_STATE", "The money is on hold until the refund request is decided.");
    }
    if (input.mode !== "BUYER_CONFIRMED") {
      if (!escrow.releaseDueAt || now.getTime() < escrow.releaseDueAt.getTime()) {
        throw new DomainError("INVALID_STATE", "The escrow time has not ended yet, so the money cannot be released.");
      }
    }
  }

  await claimEscrow(tx, escrow.id, escrow.status, {
    status: "RELEASED",
    releasedAt: now,
    releaseMode: input.mode,
    releasedById: input.actor.id ?? null,
    ...(input.notes ? { notes: input.notes } : {}),
  });

  let totalReleased = toDecimal(0);
  const sellersCount = groupItemsBySeller(order.items).size;

  for (const [sellerId, items] of groupItemsBySeller(order.items)) {
    const sellerEarningTotal = items.reduce(
      (sum, item) => sum.plus(toDecimal(item.sellerEarning)),
      toDecimal(0),
    );
    const sellerGrossTotal = items.reduce(
      (sum, item) => sum.plus(toDecimal(item.lineTotal)),
      toDecimal(0),
    );

    const updated = await tx.sellerProfile.update({
      where: { id: sellerId },
      data: {
        escrowPendingBalance: { decrement: toMoneyString(sellerEarningTotal) },
        availableBalance: { increment: toMoneyString(sellerEarningTotal) },
        lifetimeSalesEtb: { increment: toMoneyString(sellerGrossTotal) },
        completedSalesCount: { increment: items.length },
      },
      select: { userId: true, escrowPendingBalance: true, availableBalance: true },
    });
    await notify(tx, {
      userId: updated.userId,
      title: `${formatETB(sellerEarningTotal)} is freed from escrow`,
      body: `${RELEASE_REASON[input.mode]} Order ${order.orderNumber}. You can withdraw this money now.`,
      href: "/seller-dashboard/escrow?show=freed",
    });

    // Pre-release balances = post-update balances reversed.
    let runningPending = toDecimal(updated.escrowPendingBalance).plus(sellerEarningTotal);
    let runningAvailable = toDecimal(updated.availableBalance).minus(sellerEarningTotal);

    for (const item of items) {
      const earning = toDecimal(item.sellerEarning);
      runningPending = runningPending.minus(earning);
      runningAvailable = runningAvailable.plus(earning);
      await tx.sellerLedgerEntry.createMany({
        data: {
          sellerId,
          type: "ESCROW_RELEASED",
          amount: toMoneyString(earning),
          pendingAfter: toMoneyString(runningPending),
          availableAfter: toMoneyString(runningAvailable),
          orderId: order.id,
          orderItemId: item.id,
          note: `Order ${order.orderNumber} released (${input.mode})`,
        },
      });
    }

    totalReleased = totalReleased.plus(sellerEarningTotal);
  }

  await tx.order.updateMany({
    where: { id: order.id },
    data: {
      status: "COMPLETED",
      confirmedAt: order.confirmedAt ?? now,
      escrowReleaseAt: null,
    },
  });

  if (input.mode === "BUYER_CONFIRMED") {
    await recordOrderEvent(tx, {
      orderId: order.id,
      type: "ORDER_CONFIRMED",
      message: "Buyer confirmed delivery. Escrow has been released to the seller.",
      actorId: input.actor.id ?? null,
    });
  }

  const releaseMessage =
    input.mode === "AUTO_DUE"
      ? "The escrow time ended — escrow was automatically released to the seller."
      : input.mode === "ADMIN_MANUAL"
        ? "An admin released escrow to the seller after the escrow time."
        : input.mode === "DISPUTE_RESOLUTION"
          ? "The refund was not approved. Escrow released to the seller."
          : "Escrow released to the seller.";

  await recordOrderEvent(tx, {
    orderId: order.id,
    type: "ESCROW_RELEASED",
    message: releaseMessage,
    actorId: input.actor.id ?? null,
  });

  await writeAuditLog(
    {
      actor: input.actor,
      action: AUDIT_ACTIONS.escrowReleased,
      entityType: "Order",
      entityId: order.id,
      summary: `Escrow released for ${order.orderNumber} (${input.mode}): ETB ${toMoneyString(totalReleased)} to sellers`,
      metadata: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        escrowId: escrow.id,
        mode: input.mode,
        escrowAmount: toMoneyString(escrow.amount),
        sellerPayoutTotal: toMoneyString(totalReleased),
        platformFeeRetained: toMoneyString(order.platformFeeTotal),
        sellerCount: sellersCount,
      },
    },
    tx,
  );

  return {
    orderNumber: order.orderNumber,
    releasedAmount: toMoneyString(totalReleased),
    sellerCount: sellersCount,
  };
}

// ---------------------------------------------------------------------------
// 3. Refund escrow (buyer-favour dispute resolution or admin refund)
// ---------------------------------------------------------------------------

export interface RefundEscrowInput {
  orderId: string;
  actor: AuditActor;
  reason: string;
}

export interface RefundEscrowResult {
  orderNumber: string;
  refundAmount: string;
}

/**
 * Refund the buyer's payment and reverse sellers' pending escrow balances.
 * MVP manual payments are refunded outside the platform (Telebirr / bank), so
 * this records the authoritative refund decision and ledger reversal.
 */
export async function refundEscrow(
  tx: Prisma.TransactionClient,
  input: RefundEscrowInput,
): Promise<RefundEscrowResult> {
  const order = await tx.order.findUnique({
    where: { id: input.orderId },
    include: { items: true, escrow: true },
  });

  if (!order || !order.escrow) throw new DomainError("NOT_FOUND", "Escrow not found for this order.");
  const escrow = order.escrow;

  const refundableOrderStatus = ["PAID_IN_ESCROW", "DELIVERED", "DISPUTED"].includes(order.status);
  const refundableEscrowStatus = escrow.status === "HELD" || escrow.status === "FROZEN";
  if (!refundableOrderStatus || !refundableEscrowStatus) {
    throw new DomainError("INVALID_STATE", "Only funds still held (or frozen) in escrow can be refunded.");
  }

  const now = new Date();
  await claimEscrow(tx, escrow.id, escrow.status, {
    status: "REFUNDED",
    refundedAt: now,
    refundedById: input.actor.id ?? null,
    notes: input.reason,
  });

  for (const [sellerId, items] of groupItemsBySeller(order.items)) {
    const sellerEarningTotal = items.reduce(
      (sum, item) => sum.plus(toDecimal(item.sellerEarning)),
      toDecimal(0),
    );

    const updated = await tx.sellerProfile.update({
      where: { id: sellerId },
      data: { escrowPendingBalance: { decrement: toMoneyString(sellerEarningTotal) } },
      select: { userId: true, escrowPendingBalance: true, availableBalance: true },
    });
    await notify(tx, {
      userId: updated.userId,
      title: `${formatETB(sellerEarningTotal)} goes back to the buyer`,
      body: `${itemTitles(items)}, order ${order.orderNumber}, was refunded by an admin.`,
      href: "/seller-dashboard/escrow?show=refunded",
    });

    let runningPending = toDecimal(updated.escrowPendingBalance).plus(sellerEarningTotal);
    const available = toDecimal(updated.availableBalance);

    for (const item of items) {
      const earning = toDecimal(item.sellerEarning);
      runningPending = runningPending.minus(earning);
      await tx.sellerLedgerEntry.createMany({
        data: {
          sellerId,
          type: "ESCROW_REFUNDED",
          amount: toMoneyString(earning.negated()),
          pendingAfter: toMoneyString(runningPending),
          availableAfter: toMoneyString(available),
          orderId: order.id,
          orderItemId: item.id,
          note: `Order ${order.orderNumber} refunded to buyer`,
        },
      });
    }
  }

  await tx.order.updateMany({
    where: { id: order.id },
    data: { status: "REFUNDED", refundedAt: now, escrowReleaseAt: null },
  });

  await recordOrderEvent(tx, {
    orderId: order.id,
    type: "ORDER_REFUNDED",
    message: `Escrow refunded to buyer. Reason: ${input.reason}`.slice(0, 500),
    actorId: input.actor.id ?? null,
  });

  await writeAuditLog(
    {
      actor: input.actor,
      action: AUDIT_ACTIONS.escrowRefunded,
      entityType: "Order",
      entityId: order.id,
      summary: `Escrow refunded for ${order.orderNumber}: ETB ${toMoneyString(escrow.amount)} back to buyer`,
      metadata: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        escrowId: escrow.id,
        amount: toMoneyString(escrow.amount),
        platformFeeWaived: toMoneyString(order.platformFeeTotal),
        reason: input.reason,
      },
    },
    tx,
  );

  return { orderNumber: order.orderNumber, refundAmount: toMoneyString(escrow.amount) };
}

// ---------------------------------------------------------------------------
// 4. Buyer confirms delivery → immediate release
// ---------------------------------------------------------------------------

export async function confirmDeliveryByBuyer(
  buyerId: string,
  orderId: string,
): Promise<ReleaseEscrowResult> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { id: true, buyerId: true, status: true },
    });

    if (!order || order.buyerId !== buyerId) {
      throw new DomainError("NOT_FOUND", "Order not found.");
    }
    if (order.status === "PAID_IN_ESCROW") {
      throw new DomainError("INVALID_STATE", "The seller still has items to deliver before you can confirm.");
    }
    if (order.status === "DISPUTED") {
      throw new DomainError("INVALID_STATE", "You asked for a refund on this order. An admin will decide.");
    }
    if (order.status !== "DELIVERED") {
      throw new DomainError("INVALID_STATE", "Only a delivered order can be confirmed.");
    }

    return releaseEscrow(tx, {
      orderId,
      actor: { id: buyerId, role: "BUYER" },
      mode: "BUYER_CONFIRMED",
    });
  });
}

// ---------------------------------------------------------------------------
// 5. Seller marks a service / website / preorder item delivered
// ---------------------------------------------------------------------------

export interface MarkItemDeliveredInput {
  orderItemId: string;
  note?: string;
  fileIds?: string[];
}

export interface MarkItemDeliveredResult {
  orderDelivered: boolean;
  releaseDueAt: Date | null;
}

export async function markOrderItemDelivered(
  seller: { id: string; userId: string },
  input: MarkItemDeliveredInput,
): Promise<MarkItemDeliveredResult> {
  return prisma.$transaction(async (tx) => {
    const item = await tx.orderItem.findUnique({
      where: { id: input.orderItemId },
      include: {
        order: { select: { id: true, orderNumber: true, status: true } },
        deliverables: { select: { id: true, fileId: true } },
      },
    });

    if (!item || item.sellerId !== seller.id) {
      throw new DomainError("NOT_FOUND", "Order item not found.");
    }
    if (item.deliveredAt) {
      throw new DomainError("INVALID_STATE", "This item is already marked as delivered.");
    }
    if (item.productTypeSnapshot === "DIGITAL_DOWNLOAD") {
      throw new DomainError("INVALID_STATE", "Digital downloads unlock automatically once payment is confirmed.");
    }

    const order = item.order;
    if (order.status === "DISPUTED") {
      throw new DomainError("INVALID_STATE", "The buyer asked for a refund. Delivery is paused until an admin decides.");
    }
    if (order.status !== "PAID_IN_ESCROW") {
      throw new DomainError("INVALID_STATE", "You can deliver this item once the buyer's payment is confirmed in escrow.");
    }

    const note = input.note?.trim() || null;
    const fileIds = Array.from(new Set(input.fileIds ?? [])).filter(Boolean);

    if (fileIds.length === 0 && !note) {
      throw new DomainError("VALIDATION", "Attach at least one deliverable file or add a delivery note describing what was delivered.");
    }

    if (fileIds.length > 0) {
      const assets = await tx.fileAsset.findMany({ where: { id: { in: fileIds } } });
      const assetById = new Map(assets.map((asset) => [asset.id, asset]));

      for (const fileId of fileIds) {
        const asset = assetById.get(fileId);
        if (!asset || asset.purpose !== "ORDER_DELIVERABLE" || asset.uploadedById !== seller.userId) {
          throw new DomainError("VALIDATION", "One or more deliverable files are invalid. Please upload them again.");
        }
        const alreadyAttached = item.deliverables.some((existing) => existing.fileId === fileId);
        if (alreadyAttached) continue;
        await tx.orderItemDeliverable.create({
          data: {
            orderItemId: item.id,
            fileId,
            uploadedById: seller.userId,
          },
        });
      }
    }

    const now = new Date();
    await tx.orderItem.updateMany({
      where: { id: item.id },
      data: { deliveredAt: now, deliveryNote: note },
    });

    await recordOrderEvent(tx, {
      orderId: order.id,
      type: "ORDER_DELIVERED",
      message: `"${item.titleSnapshot}" was delivered by the seller.`,
      actorId: seller.userId,
    });

    const undeliveredCount = await tx.orderItem.count({
      where: { orderId: order.id, deliveredAt: null },
    });

    let releaseDueAt: Date | null = null;
    const orderDelivered = undeliveredCount === 0;

    if (orderDelivered) {
      const clock = await startEscrowClock(tx, now);
      releaseDueAt = clock.releaseDueAt;
      await tx.order.updateMany({
        where: { id: order.id },
        data: { status: "DELIVERED", deliveredAt: now, escrowReleaseAt: releaseDueAt },
      });
      await tx.escrow.updateMany({
        where: { orderId: order.id },
        data: { releaseDueAt },
      });
      await recordOrderEvent(tx, {
        orderId: order.id,
        type: "ORDER_DELIVERED",
        message: `All items are delivered. The buyer has ${clock.holdText} to confirm or ask for a refund. After that the seller is paid.`,
        actorId: seller.userId,
      });
    }

    await writeAuditLog(
      {
        actor: { id: seller.userId, role: "SELLER" },
        action: AUDIT_ACTIONS.itemDelivered,
        entityType: "OrderItem",
        entityId: item.id,
        summary: `Delivered "${item.titleSnapshot}" for order ${order.orderNumber}`,
        metadata: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          orderItemId: item.id,
          fileCount: fileIds.length,
          hasNote: Boolean(note),
          orderDelivered,
          releaseDueAt: releaseDueAt ? releaseDueAt.toISOString() : null,
        },
      },
      tx,
    );

    if (orderDelivered) {
      await writeAuditLog(
        {
          actor: { id: seller.userId, role: "SELLER" },
          action: AUDIT_ACTIONS.orderDelivered,
          entityType: "Order",
          entityId: order.id,
          summary: `Order ${order.orderNumber} fully delivered — escrow time started`,
          metadata: { orderId: order.id, releaseDueAt: releaseDueAt?.toISOString() ?? null },
        },
        tx,
      );
    }

    return { orderDelivered, releaseDueAt };
  });
}

// ---------------------------------------------------------------------------
// 6. Admin manual release (only after the escrow time has ended)
// ---------------------------------------------------------------------------

export async function adminReleaseEscrow(
  adminId: string,
  orderId: string,
): Promise<ReleaseEscrowResult> {
  return prisma.$transaction(async (tx) =>
    releaseEscrow(tx, {
      orderId,
      actor: { id: adminId, role: "ADMIN" },
      mode: "ADMIN_MANUAL",
    }),
  );
}

// ---------------------------------------------------------------------------
// 7. Auto-release sweep
// ---------------------------------------------------------------------------

export interface DueReleaseResult {
  processed: number;
  orderIds: string[];
  failed: { orderId: string; reason: string }[];
  ranAt: string;
}

/**
 * Release every escrow whose escrow time has ended and whose order is
 * DELIVERED with no dispute. Safe to call repeatedly (idempotent).
 *
 * Pages call it through releaseDueEscrows(); admins can also run it by hand.
 */
export async function processDueEscrowReleases(
  limit = 25,
  scope: { sellerId?: string; buyerId?: string } = {},
): Promise<DueReleaseResult> {
  const now = new Date();
  const due = await prisma.escrow.findMany({
    where: {
      status: "HELD",
      releaseDueAt: { lte: now },
      order: {
        status: "DELIVERED",
        dispute: { is: null },
        ...(scope.buyerId ? { buyerId: scope.buyerId } : {}),
        ...(scope.sellerId ? { items: { some: { sellerId: scope.sellerId } } } : {}),
      },
    },
    select: { orderId: true },
    orderBy: { releaseDueAt: "asc" },
    take: limit,
  });

  const releasedOrderIds: string[] = [];
  const failed: { orderId: string; reason: string }[] = [];

  for (const { orderId } of due) {
    try {
      await prisma.$transaction(async (tx) => {
        await releaseEscrow(tx, {
          orderId,
          actor: { id: null, role: null }, // system actor
          mode: "AUTO_DUE",
          notes: "Automatically released after the escrow time.",
        });
      });
      releasedOrderIds.push(orderId);
    } catch (error) {
      failed.push({
        orderId,
        reason: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  return {
    processed: releasedOrderIds.length,
    orderIds: releasedOrderIds,
    failed,
    ranAt: now.toISOString(),
  };
}

/**
 * Free the money of every order whose escrow time is over, before a page shows
 * it. A failure never breaks the page: the next visit tries again.
 */
export async function releaseDueEscrows(scope: { sellerId?: string; buyerId?: string } = {}): Promise<void> {
  try {
    const { failed } = await processDueEscrowReleases(10, scope);
    if (failed.length > 0) console.error("Some due escrows were not released", failed);
  } catch (error) {
    console.error("Due escrow release failed", error);
  }
}
