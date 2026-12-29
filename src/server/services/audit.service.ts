/**
 * Audit + order-event logging.
 *
 * AuditLog is append-only: services only ever INSERT (never update/delete).
 * Every sensitive or money-moving action must call writeAuditLog inside the same
 * database transaction as the state change so the log can never drift from reality.
 */
import type { OrderEventType, Prisma, UserRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

/** Either the root Prisma client or an interactive transaction client. */
export type DbClient = Prisma.TransactionClient | typeof prisma;

export interface AuditActor {
  id?: string | null;
  role?: UserRole | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

/** Canonical audit action names (kept stable for reporting/filtering). */
export const AUDIT_ACTIONS = {
  // auth & users
  userRegistered: "user.registered",
  userLogin: "user.login",
  userLoginLocked: "user.login_locked",
  userPasswordChanged: "user.password_changed",
  userProfileUpdated: "user.profile_updated",
  userStatusChanged: "user.status_changed",
  // sellers & KYC
  sellerApplied: "seller.applied",
  sellerUpdated: "seller.updated",
  sellerApproved: "seller.approved",
  sellerRejected: "seller.rejected",
  kycSubmitted: "kyc.submitted",
  kycApproved: "kyc.approved",
  kycRejected: "kyc.rejected",
  // catalog
  productDraftSaved: "product.draft_saved",
  productCoverUpdated: "product.cover_updated",
  productSubmitted: "product.submitted",
  productApproved: "product.approved",
  productRejected: "product.rejected",
  productChangesRequested: "product.changes_requested",
  // orders, payments, escrow
  orderPlaced: "order.created",
  paymentProofSubmitted: "payment.proof_submitted",
  paymentApproved: "payment.approved",
  paymentRejected: "payment.rejected",
  escrowHeld: "escrow.held",
  itemDelivered: "order.item_delivered",
  orderDelivered: "order.delivered",
  orderConfirmed: "order.confirmed",
  escrowReleased: "escrow.released",
  escrowRefunded: "escrow.refunded",
  // disputes
  disputeOpened: "dispute.opened",
  disputeResolved: "dispute.resolved",
  // payouts
  payoutRequested: "payout.requested",
  payoutApproved: "payout.approved",
  payoutRejected: "payout.rejected",
  payoutPaid: "payout.paid",
  // reviews & reports
  reviewCreated: "review.created",
  commentDeleted: "comment.deleted",
  reportFiled: "report.created",
  reportResolved: "report.resolved",
  // platform settings
  configUpdated: "config.updated",
  paymentAccountAdded: "payment_account.added",
  paymentAccountUpdated: "payment_account.updated",
  paymentAccountDeleted: "payment_account.deleted",
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

export interface WriteAuditInput {
  actor?: AuditActor;
  action: AuditAction | string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Prisma.InputJsonValue;
}

/** Insert an AuditLog row (createMany skips reading it back, which saves a trip to the database). Pass the active transaction client as `db`. */
export async function writeAuditLog(input: WriteAuditInput, db: DbClient = prisma): Promise<void> {
  await db.auditLog.createMany({
    data: {
      actorId: input.actor?.id ?? null,
      actorRole: input.actor?.role ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      summary: input.summary.slice(0, 500),
      metadata: input.metadata,
      ipAddress: input.actor?.ipAddress?.slice(0, 64) ?? null,
      userAgent: input.actor?.userAgent?.slice(0, 500) ?? null,
    },
  });
}

export interface RecordOrderEventInput {
  orderId: string;
  type: OrderEventType;
  message: string;
  actorId?: string | null;
  metadata?: Prisma.InputJsonValue;
}

/** Append a human-readable event to an order's timeline (escrow stepper history). */
export async function recordOrderEvent(
  db: DbClient,
  input: RecordOrderEventInput,
): Promise<void> {
  await db.orderEvent.createMany({
    data: {
      orderId: input.orderId,
      type: input.type,
      message: input.message.slice(0, 500),
      actorId: input.actorId ?? null,
      metadata: input.metadata,
    },
  });
}

/** ISO timestamp helper for audit metadata. */
export function auditTime(date: Date = new Date()): string {
  return date.toISOString();
}
