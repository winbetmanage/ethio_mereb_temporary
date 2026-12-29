/**
 * Manual payment workflow (MVP).
 *
 *   1. Buyer pays one of the visible accounts and submits the transaction ID
 *      or a screenshot → order PAYMENT_UNDER_REVIEW.
 *   2. Admin reviews the proof:
 *        APPROVE → order PAID_IN_ESCROW, escrow held, digital items unlocked
 *        REJECT  → order PAYMENT_REJECTED, buyer may submit a new proof
 *
 * Automated providers (Chapa / Telebirr / Stripe) will reuse the same approval
 * effect through /api/webhooks/payments once FEATURE_FLAGS.automatedPayments is on.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { PAYMENT_METHOD_LABELS } from "@/lib/utils/badges";
import { toMoneyString } from "@/lib/utils/money";
import type { PaymentProofInput, PaymentReviewInput } from "@/lib/validators/payment-proof.schema";
import { DomainError, type PaymentMethod } from "@/types";
import { AUDIT_ACTIONS, recordOrderEvent, writeAuditLog } from "./audit.service";
import { holdFunds } from "./escrow.service";

const proofText = (transactionRef: string | null) => (transactionRef ? `ref ${transactionRef}` : "screenshot");

/** Order.paymentMethod groups accounts by kind; the exact account is copied onto the payment. */
function methodForProvider(provider: string): PaymentMethod {
  const name = provider.toLowerCase().replace(/[^a-z]/g, "");
  if (name === "telebirr") return "TELEBIRR";
  if (name === "mpesa") return "MPESA";
  if (name === "cbebirr") return "CBE_BIRR";
  return "BANK_TRANSFER";
}

// ---------------------------------------------------------------------------
// Buyer: submit a manual payment proof
// ---------------------------------------------------------------------------

export interface SubmitManualPaymentResult {
  paymentId: string;
  orderId: string;
  orderNumber: string;
  attemptNumber: number;
}

/**
 * Attach a manual payment proof to an order that is awaiting payment.
 * Pass an interactive transaction client to make this atomic with order creation
 * (checkout does exactly that).
 */
export async function submitManualPayment(
  buyerId: string,
  input: PaymentProofInput,
  tx?: Prisma.TransactionClient,
): Promise<SubmitManualPaymentResult> {
  if (tx) return submitManualPaymentInTx(tx, buyerId, input);
  return prisma.$transaction((t) => submitManualPaymentInTx(t, buyerId, input));
}

async function submitManualPaymentInTx(
  tx: Prisma.TransactionClient,
  buyerId: string,
  input: PaymentProofInput,
): Promise<SubmitManualPaymentResult> {
  const order = await tx.order.findUnique({
    where: { id: input.orderId },
    select: {
      id: true,
      orderNumber: true,
      buyerId: true,
      status: true,
      total: true,
      currency: true,
      payments: { select: { attemptNumber: true } },
    },
  });

  if (!order || order.buyerId !== buyerId) {
    throw new DomainError("NOT_FOUND", "Order not found.");
  }
  if (order.status !== "AWAITING_PAYMENT" && order.status !== "PAYMENT_REJECTED") {
    throw new DomainError("INVALID_STATE", "This order is not awaiting a payment proof.");
  }

  const account = await tx.paymentAccount.findUnique({ where: { id: input.accountId } });
  if (!account || !account.isVisible) {
    throw new DomainError("VALIDATION", "This account is no longer used. Reload the page and choose another one.", {
      accountId: ["Choose the account you paid to."],
    });
  }

  const transactionRef = input.transactionRef || null;
  if (transactionRef) {
    const used = await tx.payment.findFirst({
      where: { transactionRef, orderId: { not: order.id }, status: { in: ["PENDING", "APPROVED"] } },
      select: { id: true },
    });
    if (used) {
      throw new DomainError("CONFLICT", "This transaction ID was already used for another order.", {
        transactionRef: ["This transaction ID was already used. Check it and try again."],
      });
    }
  }

  // The screenshot must be a private PAYMENT_RECEIPT file uploaded by this buyer.
  const receipt = input.receiptFileId
    ? await tx.fileAsset.findUnique({ where: { id: input.receiptFileId } })
    : null;
  if (input.receiptFileId && (!receipt || receipt.purpose !== "PAYMENT_RECEIPT" || receipt.uploadedById !== buyerId)) {
    throw new DomainError("VALIDATION", "We could not find your screenshot. Please upload it again.", {
      receiptFileId: ["Upload your screenshot again."],
    });
  }
  if (!transactionRef && !receipt) {
    throw new DomainError("VALIDATION", "Enter the transaction ID or upload a screenshot.");
  }

  const method = methodForProvider(account.provider);
  const attemptNumber =
    order.payments.reduce((max, payment) => Math.max(max, payment.attemptNumber), 0) + 1;

  const payment = await tx.payment.create({
    data: {
      orderId: order.id,
      attemptNumber,
      method,
      amount: order.total,
      currency: order.currency,
      transactionRef,
      payerName: input.payerName || null,
      receiptFileId: receipt?.id ?? null,
      accountId: account.id,
      accountProvider: account.provider,
      accountName: account.accountName,
      accountNumber: account.accountNumber,
      status: "PENDING",
    },
    select: { id: true },
  });

  await tx.order.updateMany({
    where: { id: order.id },
    data: { status: "PAYMENT_UNDER_REVIEW", paymentMethod: method },
  });

  await recordOrderEvent(tx, {
    orderId: order.id,
    type: "PAYMENT_PROOF_SUBMITTED",
    message: `Payment proof #${attemptNumber} submitted via ${account.provider} (${proofText(transactionRef)}). Awaiting admin verification.`,
    actorId: buyerId,
  });

  await writeAuditLog(
    {
      actor: { id: buyerId, role: "BUYER" },
      action: AUDIT_ACTIONS.paymentProofSubmitted,
      entityType: "Payment",
      entityId: payment.id,
      summary: `Payment proof #${attemptNumber} submitted for order ${order.orderNumber} (ETB ${toMoneyString(order.total)})`,
      metadata: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        attemptNumber,
        accountId: account.id,
        accountProvider: account.provider,
        accountNumber: account.accountNumber,
        transactionRef,
        amount: toMoneyString(order.total),
        receiptFileId: receipt?.id ?? null,
      },
    },
    tx,
  );

  return { paymentId: payment.id, orderId: order.id, orderNumber: order.orderNumber, attemptNumber };
}

// ---------------------------------------------------------------------------
// Admin: approve or reject a manual payment proof
// ---------------------------------------------------------------------------

export interface ReviewManualPaymentResult {
  paymentId: string;
  status: "APPROVED" | "REJECTED";
  orderId: string;
  orderStatus: "DELIVERED" | "PAID_IN_ESCROW" | "PAYMENT_REJECTED";
  escrowId?: string;
}

export async function reviewManualPayment(
  adminId: string,
  input: PaymentReviewInput,
): Promise<ReviewManualPaymentResult> {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { id: input.paymentId },
      include: {
        order: { select: { id: true, orderNumber: true, status: true, total: true } },
      },
    });

    if (!payment) throw new DomainError("NOT_FOUND", "Payment proof not found.");
    if (payment.status !== "PENDING") {
      throw new DomainError("INVALID_STATE", "This payment proof has already been reviewed.");
    }

    const order = payment.order;
    if (order.status !== "PAYMENT_UNDER_REVIEW") {
      throw new DomainError("INVALID_STATE", "This order is not awaiting payment verification.");
    }

    const actor = { id: adminId, role: "ADMIN" as const };
    const now = new Date();

    // Claim it first, so two admins deciding at the same moment can't both succeed.
    const claimed = await tx.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: {
        status: input.decision === "APPROVE" ? "APPROVED" : "REJECTED",
        reviewerId: adminId,
        reviewedAt: now,
        seenAt: payment.seenAt ?? now,
      },
    });
    if (claimed.count === 0) {
      throw new DomainError("INVALID_STATE", "This payment proof has already been reviewed.");
    }
    const methodLabel = payment.accountProvider ?? PAYMENT_METHOD_LABELS[payment.method];

    if (input.decision === "REJECT") {
      const reason = input.reason.trim();
      if (reason.length < 5) {
        throw new DomainError("VALIDATION", "Give the buyer a clear reason for rejecting this payment.", {
          reason: ["Explain why the payment proof was rejected (at least 5 characters)."],
        });
      }

      await tx.payment.updateMany({
        where: { id: payment.id },
        data: { rejectionReason: reason },
      });
      await tx.order.updateMany({
        where: { id: order.id },
        data: { status: "PAYMENT_REJECTED" },
      });
      await recordOrderEvent(tx, {
        orderId: order.id,
        type: "PAYMENT_REJECTED",
        message: `Payment proof #${payment.attemptNumber} (${methodLabel}, ${proofText(payment.transactionRef)}) was rejected: ${reason}`.slice(0, 500),
        actorId: adminId,
      });
      await writeAuditLog(
        {
          actor,
          action: AUDIT_ACTIONS.paymentRejected,
          entityType: "Payment",
          entityId: payment.id,
          summary: `Rejected payment proof #${payment.attemptNumber} for order ${order.orderNumber}`,
          metadata: {
            orderId: order.id,
            orderNumber: order.orderNumber,
            attemptNumber: payment.attemptNumber,
            amount: toMoneyString(payment.amount),
            method: payment.method,
            transactionRef: payment.transactionRef,
            reason,
          },
        },
        tx,
      );

      return {
        paymentId: payment.id,
        status: "REJECTED",
        orderId: order.id,
        orderStatus: "PAYMENT_REJECTED",
      };
    }

    // ---- APPROVE: move the order into escrow ----
    await tx.payment.updateMany({
      where: { id: payment.id },
      data: { rejectionReason: null },
    });

    await tx.order.updateMany({
      where: { id: order.id },
      data: { status: "PAID_IN_ESCROW", paidAt: now, paymentMethod: payment.method },
    });

    await recordOrderEvent(tx, {
      orderId: order.id,
      type: "PAYMENT_APPROVED",
      message: `Payment confirmed via ${methodLabel} (${proofText(payment.transactionRef)}). Funds are now protected by escrow.`,
      actorId: adminId,
    });

    // Creates the Escrow row, holds seller earnings, unlocks digital downloads and
    // moves the order to DELIVERED when every item is an instant digital product.
    const hold = await holdFunds(tx, { orderId: order.id, actor });

    await writeAuditLog(
      {
        actor,
        action: AUDIT_ACTIONS.paymentApproved,
        entityType: "Payment",
        entityId: payment.id,
        summary: `Approved payment of ETB ${toMoneyString(payment.amount)} for order ${order.orderNumber}`,
        metadata: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          attemptNumber: payment.attemptNumber,
          amount: toMoneyString(payment.amount),
          method: payment.method,
          transactionRef: payment.transactionRef,
          escrowId: hold.escrowId,
          orderDelivered: hold.orderDelivered,
          releaseDueAt: hold.releaseDueAt ? hold.releaseDueAt.toISOString() : null,
        },
      },
      tx,
    );

    return {
      paymentId: payment.id,
      status: "APPROVED",
      orderId: order.id,
      orderStatus: hold.orderDelivered ? "DELIVERED" : "PAID_IN_ESCROW",
      escrowId: hold.escrowId,
    };
  });
}

/** Refund requests an admin has looked at. Without ids, every one. */
export async function markRefundsSeen(ids?: string[]): Promise<void> {
  await prisma.dispute.updateMany({
    where: { seenAt: null, ...(ids ? { id: { in: ids } } : {}) },
    data: { seenAt: new Date() },
  });
}

/** Turn the unread notification off for payments an admin has looked at. */
export async function markPaymentsSeen(paymentIds?: string[]): Promise<void> {
  await prisma.payment.updateMany({
    where: { seenAt: null, ...(paymentIds ? { id: { in: paymentIds } } : {}) },
    data: { seenAt: new Date() },
  });
}
