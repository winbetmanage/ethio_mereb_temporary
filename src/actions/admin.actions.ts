"use server";
/**
 * Admin Server Actions — every sensitive / money-moving operation.
 *
 * Each action: validate input (Zod) → require ADMIN → call the domain service
 * (which writes AuditLog + OrderEvent inside its transaction) → revalidate the
 * affected admin + storefront routes.
 */
//
//
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { paymentReviewSchema } from "@/lib/validators/payment-proof.schema";
import { productDecisionSchema } from "@/lib/validators/product.schema";
import { resolveDisputeSchema } from "@/lib/validators/dispute.schema";
import { AUDIT_ACTIONS, writeAuditLog } from "@/server/services/audit.service";
import { resolveDispute } from "@/server/services/dispute.service";
import { adminReleaseEscrow, processDueEscrowReleases } from "@/server/services/escrow.service";
import { reviewManualPayment } from "@/server/services/payment-manual.service";
import { reviewKyc, reviewPayout, reviewSellerApplication } from "@/server/services/payout.service";
import { reviewProduct } from "@/server/services/product-review.service";
import type { ActionState } from "@/types";
import { checkboxField, parseInput, toActionError } from "./helpers";

function revalidateAdmin() {
  revalidatePath("/admin");
  revalidatePath("/admin/orders");
}

// ---------------------------------------------------------------------------
// Manual payment confirmation
// ---------------------------------------------------------------------------

export async function reviewPaymentAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("ADMIN", "/admin/payments");
    const input = parseInput(paymentReviewSchema, {
      paymentId: formData.get("paymentId"),
      decision: formData.get("decision"),
      reason: formData.get("reason") ?? "",
    });

    const result = await reviewManualPayment(session.id, input);

    revalidatePath("/admin/payments");
    revalidateAdmin();
    revalidatePath("/orders");

    return {
      ok: true,
      message:
        result.status === "APPROVED"
          ? `Payment approved. The order is now protected by escrow (${result.orderStatus === "DELIVERED" ? "digital delivery unlocked" : "seller notified to deliver"}).`
          : "Payment proof rejected. The buyer can submit a new proof.",
    };
  } catch (error) {
    return toActionError(error);
  }
}

// ---------------------------------------------------------------------------
// Product moderation
// ---------------------------------------------------------------------------

export async function reviewProductAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("ADMIN", "/admin/products");
    const input = parseInput(productDecisionSchema, {
      productId: formData.get("productId"),
      decision: formData.get("decision"),
      notes: formData.get("notes") ?? "",
    });

    const result = await reviewProduct(session.id, input);

    revalidatePath("/admin/products");
    revalidateAdmin();
    revalidatePath("/catalog");
    revalidatePath("/");

    const message =
      result.status === "APPROVED"
        ? "Product approved — it is now live on the storefront."
        : result.status === "REJECTED"
          ? "Product rejected. The seller can see your notes and resubmit."
          : "Changes requested. The seller has been notified via their product list.";

    return { ok: true, message };
  } catch (error) {
    return toActionError(error);
  }
}

// ---------------------------------------------------------------------------
// Seller applications & KYC
// ---------------------------------------------------------------------------

const sellerDecisionSchema = z
  .object({
    sellerId: z.string().trim().min(8).max(40),
    decision: z.enum(["APPROVE", "REJECT"], {
      errorMap: () => ({ message: "Choose whether to approve or reject the application." }),
    }),
    notes: z.string().trim().max(2000).optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (data.decision === "REJECT" && data.notes.length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["notes"],
        message: "Explain why the application was rejected (at least 5 characters).",
      });
    }
  });

export async function reviewSellerAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("ADMIN", "/admin/sellers");
    const input = parseInput(sellerDecisionSchema, {
      sellerId: formData.get("sellerId"),
      decision: formData.get("decision"),
      notes: formData.get("notes") ?? "",
    });

    await reviewSellerApplication(session.id, input);

    revalidatePath("/admin/sellers");
    revalidateAdmin();
    revalidatePath("/become-seller");
    revalidatePath("/seller-dashboard", "layout");

    return {
      ok: true,
      message:
        input.decision === "APPROVE"
          ? "Seller approved. They can now add products."
          : "Seller application rejected. The applicant can update and re-apply.",
    };
  } catch (error) {
    return toActionError(error);
  }
}

const kycDecisionSchema = z
  .object({
    submissionId: z.string().trim().min(8).max(40),
    decision: z.enum(["APPROVE", "REJECT"], {
      errorMap: () => ({ message: "Choose whether to verify or reject the KYC submission." }),
    }),
    notes: z.string().trim().max(2000).optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (data.decision === "REJECT" && data.notes.length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["notes"],
        message: "Explain why the KYC submission was rejected (at least 5 characters).",
      });
    }
  });

export async function reviewKycAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("ADMIN", "/admin/sellers");
    const input = parseInput(kycDecisionSchema, {
      submissionId: formData.get("submissionId"),
      decision: formData.get("decision"),
      notes: formData.get("notes") ?? "",
    });

    await reviewKyc(session.id, input);

    revalidatePath("/admin/sellers");
    revalidateAdmin();
    revalidatePath("/seller-dashboard/verification");
    revalidatePath("/seller-dashboard/payouts");

    return {
      ok: true,
      message:
        input.decision === "APPROVE"
          ? "KYC verified. The seller's payouts are now unlocked."
          : "KYC submission rejected. The seller can resubmit their documents.",
    };
  } catch (error) {
    return toActionError(error);
  }
}

// ---------------------------------------------------------------------------
// Dispute resolution
// ---------------------------------------------------------------------------

export async function resolveDisputeAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("ADMIN", "/admin/disputes");
    const input = parseInput(resolveDisputeSchema, {
      disputeId: formData.get("disputeId"),
      resolution: formData.get("resolution"),
      notes: formData.get("notes"),
    });

    const result = await resolveDispute(session.id, input);

    revalidatePath("/admin/disputes");
    revalidateAdmin();
    revalidatePath("/orders");

    return {
      ok: true,
      message:
        result.status === "RESOLVED_REFUND_BUYER"
          ? "Dispute resolved: the buyer is refunded and the seller's pending balance was reversed."
          : "Dispute resolved: escrow was released to the seller.",
    };
  } catch (error) {
    return toActionError(error);
  }
}

// ---------------------------------------------------------------------------
// Escrow release
// ---------------------------------------------------------------------------

const releaseSchema = z.object({
  orderId: z.string().trim().min(8).max(40),
});

export async function releaseEscrowAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("ADMIN", "/admin/orders");
    const input = parseInput(releaseSchema, { orderId: formData.get("orderId") });

    const result = await adminReleaseEscrow(session.id, input.orderId);

    revalidateAdmin();
    revalidatePath(`/admin/orders/${input.orderId}`);
    revalidatePath("/seller-dashboard/payouts");

    return {
      ok: true,
      message: `Escrow released for ${result.orderNumber}: ETB ${result.releasedAmount} to ${result.sellerCount} seller(s).`,
    };
  } catch (error) {
    return toActionError(error);
  }
}

export async function runAutoReleasesAction(
  _prevState: ActionState,
  _formData: FormData,
): Promise<ActionState> {
  try {
    await requireRole("ADMIN", "/admin/orders");
    const result = await processDueEscrowReleases();

    revalidateAdmin();
    revalidatePath("/admin/payouts");

    const failedNote = result.failed.length > 0 ? ` ${result.failed.length} failed — see server logs.` : "";
    return {
      ok: true,
      message:
        result.processed > 0
          ? `Auto-release complete: ${result.processed} escrow${result.processed === 1 ? "" : "s"} released.${failedNote}`
          : `No escrow is due for auto-release right now.${failedNote}`,
    };
  } catch (error) {
    return toActionError(error);
  }
}

// ---------------------------------------------------------------------------
// Payout processing
// ---------------------------------------------------------------------------

const payoutDecisionSchema = z
  .object({
    payoutId: z.string().trim().min(8).max(40),
    decision: z.enum(["APPROVE", "REJECT", "MARK_PAID"], {
      errorMap: () => ({ message: "Choose a payout decision." }),
    }),
    reference: z.string().trim().max(120).optional().default(""),
    rejectionReason: z.string().trim().max(1000).optional().default(""),
    notes: z.string().trim().max(1000).optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (data.decision === "MARK_PAID" && data.reference.length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reference"],
        message: "Enter the transfer or Telebirr reference used to pay the seller.",
      });
    }
    if (data.decision === "REJECT" && data.rejectionReason.length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["rejectionReason"],
        message: "Explain why the payout was rejected (at least 5 characters).",
      });
    }
  });

export async function reviewPayoutAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("ADMIN", "/admin/payouts");
    const input = parseInput(payoutDecisionSchema, {
      payoutId: formData.get("payoutId"),
      decision: formData.get("decision"),
      reference: formData.get("reference") ?? "",
      rejectionReason: formData.get("rejectionReason") ?? "",
      notes: formData.get("notes") ?? "",
    });

    const result = await reviewPayout(session.id, {
      payoutId: input.payoutId,
      decision: input.decision,
      reference: input.reference || undefined,
      rejectionReason: input.rejectionReason || undefined,
      notes: input.notes || undefined,
    });

    revalidatePath("/admin/payouts");
    revalidateAdmin();
    revalidatePath("/seller-dashboard/payouts");
    revalidatePath("/seller-dashboard");

    const message =
      result.status === "APPROVED"
        ? "Payout approved and added to this week's batch. Mark it as paid once the transfer is done."
        : result.status === "PAID"
          ? "Payout marked as paid. The seller can see the payment reference."
          : "Payout rejected. The reserved amount was returned to the seller's available balance.";

    return { ok: true, message };
  } catch (error) {
    return toActionError(error);
  }
}

// ---------------------------------------------------------------------------
// Listing reports
// ---------------------------------------------------------------------------

const reportDecisionSchema = z
  .object({
    reportId: z.string().trim().min(8).max(40),
    decision: z.enum(["RESOLVE", "DISMISS"], {
      errorMap: () => ({ message: "Choose how to handle this report." }),
    }),
    notes: z
      .string()
      .trim()
      .min(5, "Add a short resolution note (at least 5 characters).")
      .max(2000),
  });

export async function reviewReportAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("ADMIN", "/admin/reports");
    const input = parseInput(reportDecisionSchema, {
      reportId: formData.get("reportId"),
      decision: formData.get("decision"),
      notes: formData.get("notes") ?? "",
    });
    const suspendProduct =
      input.decision === "RESOLVE" && checkboxField(formData, "suspendProduct") === true;

    const result = await prisma.$transaction(async (tx) => {
      const report = await tx.report.findUnique({
        where: { id: input.reportId },
        include: { product: { select: { id: true, title: true, status: true, sellerId: true } } },
      });
      if (!report) throw new Error("Report not found.");
      if (report.status !== "OPEN") throw new Error("This report has already been reviewed.");

      const nextStatus = input.decision === "RESOLVE" ? "RESOLVED" : "DISMISSED";
      await tx.report.update({
        where: { id: report.id },
        data: {
          status: nextStatus,
          resolutionNotes: input.notes,
          reviewedById: session.id,
          reviewedAt: new Date(),
        },
      });

      let productSuspended = false;
      if (suspendProduct && report.productId) {
        await tx.product.update({
          where: { id: report.productId },
          data: { status: "SUSPENDED" },
        });
        productSuspended = true;
        await writeAuditLog(
          {
            actor: { id: session.id, role: session.role },
            action: "product.suspended",
            entityType: "Product",
            entityId: report.productId,
            summary: `Suspended listing "${report.product?.title ?? report.productId}" after a report`,
            metadata: {
              productId: report.productId,
              reportId: report.id,
              previousStatus: report.product?.status ?? null,
              sellerId: report.product?.sellerId ?? null,
            },
          },
          tx,
        );
      }

      await writeAuditLog(
        {
          actor: { id: session.id, role: session.role },
          action: AUDIT_ACTIONS.reportResolved,
          entityType: "Report",
          entityId: report.id,
          summary: `${nextStatus === "RESOLVED" ? "Resolved" : "Dismissed"} report on ${report.product ? `"${report.product.title}"` : "a user"}: ${report.reason}`,
          metadata: {
            reportId: report.id,
            decision: input.decision,
            productId: report.productId,
            reportedUserId: report.reportedUserId,
            productSuspended,
            notes: input.notes,
          },
        },
        tx,
      );

      return { nextStatus, productSuspended };
    });

    revalidatePath("/admin/reports");
    revalidateAdmin();
    revalidatePath("/catalog");
    revalidatePath("/");

    return {
      ok: true,
      message:
        result.nextStatus === "DISMISSED"
          ? "Report dismissed. No action was taken against the listing."
          : result.productSuspended
            ? "Report resolved and the listing has been suspended."
            : "Report resolved and the reporter's concern was recorded.",
    };
  } catch (error) {
    return toActionError(error);
  }
}

// ---------------------------------------------------------------------------
// User management
// ---------------------------------------------------------------------------

const userStatusSchema = z.object({
  userId: z.string().trim().min(8).max(40),
  status: z.enum(["ACTIVE", "SUSPENDED"], {
    errorMap: () => ({ message: "Choose active or suspended." }),
  }),
  reason: z.string().trim().max(500).optional().default(""),
});

export async function updateUserStatusAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("ADMIN", "/admin/users");
    const input = parseInput(userStatusSchema, {
      userId: formData.get("userId"),
      status: formData.get("status"),
      reason: formData.get("reason") ?? "",
    });

    if (input.userId === session.id) {
      return { ok: false, message: "You cannot change the status of your own account." };
    }

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: input.userId },
        select: { id: true, email: true, role: true, status: true },
      });
      if (!user) throw new Error("User not found.");
      if (user.role === "ADMIN") {
        return { error: "Admin accounts cannot be suspended from this screen." as const };
      }
      if (user.status === input.status) {
        return { error: `This user is already ${input.status.toLowerCase()}.` as const };
      }

      await tx.user.update({ where: { id: user.id }, data: { status: input.status } });

      await writeAuditLog(
        {
          actor: { id: session.id, role: session.role },
          action: AUDIT_ACTIONS.userStatusChanged,
          entityType: "User",
          entityId: user.id,
          summary: `${input.status === "SUSPENDED" ? "Suspended" : "Reactivated"} ${user.email} (${user.role})`,
          metadata: {
            userId: user.id,
            email: user.email,
            role: user.role,
            previousStatus: user.status,
            status: input.status,
            reason: input.reason || null,
          },
        },
        tx,
      );

      return { error: null };
    });

    if (result.error) return { ok: false, message: result.error };

    revalidatePath("/admin/users");
    revalidateAdmin();

    return {
      ok: true,
      message:
        input.status === "SUSPENDED"
          ? "User suspended. Their sessions are invalidated immediately."
          : "User reactivated.",
    };
  } catch (error) {
    return toActionError(error);
  }
}
