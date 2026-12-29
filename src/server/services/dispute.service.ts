/**
 * Refund requests (stored as Dispute).
 *
 * Asking for a refund freezes escrow immediately (auto-release stops). An admin
 * either refunds the buyer or releases the money to the seller. The decision is
 * final: one request per order.
 */
import { prisma } from "@/lib/db/prisma";
import { DISPUTE_REASON_LABELS } from "@/lib/utils/badges";
import { toMoneyString } from "@/lib/utils/money";
import type { OpenDisputeInput, ResolveDisputeInput } from "@/lib/validators/dispute.schema";
import { DomainError } from "@/types";
import { AUDIT_ACTIONS, recordOrderEvent, writeAuditLog } from "./audit.service";
import { claimEscrow, refundEscrow, releaseEscrow } from "./escrow.service";
import { notify } from "./notification.service";

export interface OpenDisputeResult {
  disputeId: string;
  orderId: string;
}

/**
 * Buyer asks for a refund on a paid or delivered order inside the escrow time.
 * Escrow is frozen (`FROZEN`) and the order moves to `DISPUTED`.
 */
export async function openDispute(
  buyerId: string,
  input: OpenDisputeInput,
): Promise<OpenDisputeResult> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: input.orderId },
      select: {
        id: true,
        orderNumber: true,
        buyerId: true,
        status: true,
        escrow: { select: { id: true, status: true, releaseDueAt: true, amount: true } },
        dispute: { select: { id: true, status: true } },
      },
    });

    if (!order || order.buyerId !== buyerId) {
      throw new DomainError("NOT_FOUND", "Order not found.");
    }
    if (order.dispute) {
      throw new DomainError("CONFLICT", "You already asked for a refund on this order.");
    }
    if (order.status !== "DELIVERED" && order.status !== "PAID_IN_ESCROW") {
      throw new DomainError("INVALID_STATE", "You can only ask for a refund on a paid order.");
    }
    if (!order.escrow || order.escrow.status !== "HELD") {
      throw new DomainError("INVALID_STATE", "The seller was already paid for this order, so it can no longer be refunded.");
    }

    const now = new Date();
    if (order.status === "DELIVERED") {
      // Dispute window: the escrow time, counted from the moment delivery completed
      // (for digital orders that is the moment downloads became available).
      if (!order.escrow.releaseDueAt) {
        throw new DomainError("INVALID_STATE", "Escrow release date is missing for this order. Please contact support.");
      }
      if (now.getTime() > order.escrow.releaseDueAt.getTime()) {
        throw new DomainError(
          "INVALID_STATE",
          "The time to ask for a refund on this order is over.",
        );
      }
    }

    if (input.evidenceFileId) {
      const asset = await tx.fileAsset.findUnique({ where: { id: input.evidenceFileId } });
      if (!asset || asset.purpose !== "DISPUTE_EVIDENCE" || asset.uploadedById !== buyerId) {
        throw new DomainError("VALIDATION", "The evidence file is invalid. Please upload it again.", {
          evidenceFileId: ["Upload the evidence file again."],
        });
      }
    }

    // Freeze the escrow first: this stops the automatic release from paying it out.
    await claimEscrow(tx, order.escrow.id, "HELD", {
      status: "FROZEN",
      frozenAt: now,
      freezeReason: input.description.slice(0, 500),
    });

    const dispute = await tx.dispute.create({
      data: {
        orderId: order.id,
        raisedById: buyerId,
        reason: input.reason,
        description: input.description,
        contact: input.contact,
        evidenceFileId: input.evidenceFileId ?? null,
        status: "OPEN",
      },
      select: { id: true },
    });

    await tx.order.updateMany({
      where: { id: order.id },
      data: { status: "DISPUTED", escrowReleaseAt: null },
    });

    const reasonLabel = DISPUTE_REASON_LABELS[input.reason];

    await recordOrderEvent(tx, {
      orderId: order.id,
      type: "DISPUTE_OPENED",
      message: `Refund requested (${reasonLabel}). The money is on hold until an admin decides.`,
      actorId: buyerId,
    });

    const sellers = await tx.sellerProfile.findMany({
      where: { orderItems: { some: { orderId: order.id } } },
      select: { userId: true },
    });
    for (const seller of sellers) {
      await notify(tx, {
        userId: seller.userId,
        title: "A buyer asked for a refund",
        body: `Order ${order.orderNumber}: ${reasonLabel}. The money is on hold until an admin decides.`,
        href: "/seller-dashboard/escrow",
      });
    }

    await writeAuditLog(
      {
        actor: { id: buyerId, role: "BUYER" },
        action: AUDIT_ACTIONS.disputeOpened,
        entityType: "Dispute",
        entityId: dispute.id,
        summary: `Refund requested on order ${order.orderNumber}: ${reasonLabel}`,
        metadata: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          escrowId: order.escrow.id,
          escrowAmount: toMoneyString(order.escrow.amount),
          reason: input.reason,
          evidenceFileId: input.evidenceFileId ?? null,
        },
      },
      tx,
    );

    return { disputeId: dispute.id, orderId: order.id };
  });
}

export interface ResolveDisputeResult {
  disputeId: string;
  status: "RESOLVED_REFUND_BUYER" | "RESOLVED_RELEASE_SELLER";
  orderStatus: "REFUNDED" | "COMPLETED";
}

/**
 * Admin resolves an open dispute.
 *   REFUND_BUYER   → escrow refunded to the buyer, order REFUNDED
 *   RELEASE_SELLER → escrow released to the seller(s), order COMPLETED
 */
export async function resolveDispute(
  adminId: string,
  input: ResolveDisputeInput,
): Promise<ResolveDisputeResult> {
  return prisma.$transaction(async (tx) => {
    const dispute = await tx.dispute.findUnique({
      where: { id: input.disputeId },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            escrow: { select: { id: true, status: true, amount: true } },
          },
        },
      },
    });

    if (!dispute) throw new DomainError("NOT_FOUND", "Refund request not found.");
    if (dispute.status !== "OPEN" && dispute.status !== "UNDER_REVIEW") {
      throw new DomainError("INVALID_STATE", "This refund request was already decided.");
    }

    const order = dispute.order;
    if (order.status !== "DISPUTED" || !order.escrow || order.escrow.status !== "FROZEN") {
      throw new DomainError("INVALID_STATE", "The money for this order is not on hold, so the request cannot be decided.");
    }

    const actor = { id: adminId, role: "ADMIN" as const };
    const now = new Date();
    const notes = input.notes.trim();

    if (input.resolution === "REFUND_BUYER") {
      const refund = await refundEscrow(tx, {
        orderId: order.id,
        actor,
        reason: `Refund approved: ${notes}`,
      });

      await tx.dispute.updateMany({
        where: { id: dispute.id },
        data: {
          status: "RESOLVED_REFUND_BUYER",
          resolutionNotes: notes,
          resolvedById: adminId,
          resolvedAt: now,
        },
      });

      await recordOrderEvent(tx, {
        orderId: order.id,
        type: "DISPUTE_RESOLVED",
        message: "The refund was approved. The money goes back to the buyer.",
        actorId: adminId,
      });

      await writeAuditLog(
        {
          actor,
          action: AUDIT_ACTIONS.disputeResolved,
          entityType: "Dispute",
          entityId: dispute.id,
          summary: `Dispute on ${order.orderNumber} resolved: buyer refunded ETB ${refund.refundAmount}`,
          metadata: {
            orderId: order.id,
            orderNumber: order.orderNumber,
            resolution: "REFUND_BUYER",
            refundAmount: refund.refundAmount,
            notes,
          },
        },
        tx,
      );

      return {
        disputeId: dispute.id,
        status: "RESOLVED_REFUND_BUYER",
        orderStatus: "REFUNDED",
      };
    }

    const release = await releaseEscrow(tx, {
      orderId: order.id,
      actor,
      mode: "DISPUTE_RESOLUTION",
      notes: `Refund not approved: ${notes}`,
    });

    await tx.dispute.updateMany({
      where: { id: dispute.id },
      data: {
        status: "RESOLVED_RELEASE_SELLER",
        resolutionNotes: notes,
        resolvedById: adminId,
        resolvedAt: now,
      },
    });

    await recordOrderEvent(tx, {
      orderId: order.id,
      type: "DISPUTE_RESOLVED",
      message: "The refund was not approved. The seller has been paid.",
      actorId: adminId,
    });

    await writeAuditLog(
      {
        actor,
        action: AUDIT_ACTIONS.disputeResolved,
        entityType: "Dispute",
        entityId: dispute.id,
        summary: `Dispute on ${order.orderNumber} resolved: seller paid ETB ${release.releasedAmount}`,
        metadata: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          resolution: "RELEASE_SELLER",
          releasedAmount: release.releasedAmount,
          notes,
        },
      },
      tx,
    );

    return {
      disputeId: dispute.id,
      status: "RESOLVED_RELEASE_SELLER",
      orderStatus: "COMPLETED",
    };
  });
}
