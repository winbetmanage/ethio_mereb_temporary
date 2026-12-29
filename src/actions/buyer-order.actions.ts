"use server";
/**
 * Buyer order Server Actions: confirm delivery (release escrow), ask for a refund
 * (freeze escrow), submit a verified review, and report a listing.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuth, requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { openDisputeSchema } from "@/lib/validators/dispute.schema";
import { reviewSchema } from "@/lib/validators/review.schema";
import { AUDIT_ACTIONS, writeAuditLog } from "@/server/services/audit.service";
import { openDispute } from "@/server/services/dispute.service";
import { confirmDeliveryByBuyer } from "@/server/services/escrow.service";
import { createOrderReview } from "@/server/services/review.service";
import type { ActionState } from "@/types";
import { fieldErrorsFromZod, optionalString, parseInput, stringField, toActionError } from "./helpers";

// ---------------------------------------------------------------------------
// Confirm delivery → release escrow immediately
// ---------------------------------------------------------------------------

export async function confirmDeliveryAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("BUYER", "/orders");
    const orderId = stringField(formData, "orderId");
    if (orderId.length < 8) return { ok: false, message: "Order not found." };

    const result = await confirmDeliveryByBuyer(session.id, orderId);

    revalidatePath(`/orders/${orderId}`);
    revalidatePath("/orders");
    revalidatePath("/seller-dashboard");
    revalidatePath("/seller-dashboard/payouts");
    revalidatePath("/admin");
    revalidatePath("/admin/orders");

    return {
      ok: true,
      message: `Delivery confirmed. ETB ${result.releasedAmount} has been released from escrow to the seller.`,
    };
  } catch (error) {
    return toActionError(error);
  }
}

// ---------------------------------------------------------------------------
// Ask for a refund → freeze escrow
// ---------------------------------------------------------------------------

export async function requestRefundAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("BUYER", "/orders");

    const input = parseInput(openDisputeSchema, {
      orderId: formData.get("orderId"),
      reason: formData.get("reason"),
      description: formData.get("description"),
      contact: formData.get("contact") ?? "",
      evidenceFileId: optionalString(formData, "evidenceFileId") ?? "",
    });

    const result = await openDispute(session.id, input);

    revalidatePath(`/orders/${result.orderId}`);
    revalidatePath("/orders");
    revalidatePath("/account");
    revalidatePath("/seller-dashboard", "layout");
    revalidatePath("/admin");
    revalidatePath("/admin/disputes");
    revalidatePath("/admin/orders");

    return {
      ok: true,
      message: "Request sent. Your money is on hold until an admin decides.",
    };
  } catch (error) {
    return toActionError(error);
  }
}

// ---------------------------------------------------------------------------
// Review a completed order item (1–5 stars)
// ---------------------------------------------------------------------------

export async function submitReviewAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("BUYER", "/orders");

    const input = parseInput(reviewSchema, {
      orderItemId: formData.get("orderItemId"),
      rating: formData.get("rating"),
      title: formData.get("title") ?? "",
      comment: formData.get("comment") ?? "",
    });

    await createOrderReview(session.id, input);

    const orderId = stringField(formData, "orderId");
    if (orderId.length >= 8) revalidatePath(`/orders/${orderId}`);
    revalidatePath("/orders");
    revalidatePath("/");

    return { ok: true, message: "Thank you — your review is now live." };
  } catch (error) {
    return toActionError(error);
  }
}

// ---------------------------------------------------------------------------
// Report a listing
// ---------------------------------------------------------------------------

const REPORT_REASONS = {
  COUNTERFEIT_OR_STOLEN: "Stolen or counterfeit work",
  MISLEADING_DESCRIPTION: "Misleading description or scope",
  PROHIBITED_CONTENT: "Prohibited or inappropriate content",
  SPAM_OR_SCAM: "Spam or suspected scam",
  OTHER: "Something else",
} as const;

const reportSchema = z.object({
  productId: z.string().trim().min(8).max(40),
  reason: z.enum(
    ["COUNTERFEIT_OR_STOLEN", "MISLEADING_DESCRIPTION", "PROHIBITED_CONTENT", "SPAM_OR_SCAM", "OTHER"],
    { errorMap: () => ({ message: "Choose a reason for the report." }) },
  ),
  details: z
    .string()
    .trim()
    .min(10, "Describe the issue in at least 10 characters.")
    .max(2000, "Keep the details under 2000 characters."),
});

export async function fileReportAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireAuth("/");
    if (session.role === "ADMIN") {
      return { ok: false, message: "Admins moderate reports from the admin dashboard." };
    }

    const parsed = reportSchema.safeParse({
      productId: formData.get("productId"),
      reason: formData.get("reason"),
      details: formData.get("details"),
    });
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? "Please check the report details.",
        fieldErrors: fieldErrorsFromZod(parsed.error),
      };
    }
    const input = parsed.data;

    const product = await prisma.product.findFirst({
      where: { id: input.productId, status: "APPROVED", seller: { status: "APPROVED" } },
      select: { id: true, title: true, slug: true, seller: { select: { userId: true } } },
    });
    if (!product) {
      return { ok: false, message: "This listing is no longer available." };
    }
    if (product.seller.userId === session.id) {
      return { ok: false, message: "You cannot report your own listing." };
    }

    const reasonLabel = REPORT_REASONS[input.reason];

    const report = await prisma.$transaction(async (tx) => {
      const created = await tx.report.create({
        data: {
          reporterId: session.id,
          productId: product.id,
          reportedUserId: product.seller.userId,
          reason: reasonLabel,
          details: input.details,
          status: "OPEN",
        },
        select: { id: true },
      });

      await writeAuditLog(
        {
          actor: { id: session.id, role: session.role },
          action: AUDIT_ACTIONS.reportFiled,
          entityType: "Report",
          entityId: created.id,
          summary: `Reported listing "${product.title}": ${reasonLabel}`,
          metadata: {
            reportId: created.id,
            productId: product.id,
            reason: input.reason,
            reasonLabel,
            reportedUserId: product.seller.userId,
          },
        },
        tx,
      );

      return created;
    });

    revalidatePath("/admin/reports");
    revalidatePath("/admin");

    return {
      ok: true,
      message: `Report submitted (${report.id.slice(-6)}). Our moderators will review this listing.`,
    };
  } catch (error) {
    return toActionError(error);
  }
}
