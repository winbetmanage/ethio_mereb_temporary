"use server";
/**
 * Seller order Server Actions: mark a service / website / preorder item as
 * delivered (with deliverables + note), request a payout, and submit KYC.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/guards";
import { markOrderItemDelivered } from "@/server/services/escrow.service";
import { requestPayout, savePayoutAccount, submitKyc } from "@/server/services/payout.service";
import { payoutAccountSchema } from "@/lib/validators/settings.schema";
import type { ActionState } from "@/types";
import { fieldErrorsFromZod, parseInput, stringArrayField, toActionError } from "./helpers";

// ---------------------------------------------------------------------------
// Mark an order item as delivered
// ---------------------------------------------------------------------------

const markDeliveredSchema = z.object({
  orderItemId: z.string().trim().min(8).max(40),
  note: z.string().trim().max(2000, "Keep the delivery note under 2000 characters.").optional().default(""),
});

export async function markDeliveredAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("SELLER", "/seller-dashboard/orders");
    if (!session.sellerId) return { ok: false, message: "Seller profile not found." };

    const parsed = markDeliveredSchema.safeParse({
      orderItemId: formData.get("orderItemId"),
      note: formData.get("note") ?? "",
    });
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? "Please check the delivery details.",
        fieldErrors: fieldErrorsFromZod(parsed.error),
      };
    }

    const fileIds = stringArrayField(formData, "fileIds");
    const result = await markOrderItemDelivered(
      { id: session.sellerId, userId: session.id },
      {
        orderItemId: parsed.data.orderItemId,
        note: parsed.data.note || undefined,
        fileIds,
      },
    );

    revalidatePath("/seller-dashboard/orders");
    revalidatePath("/seller-dashboard");
    revalidatePath("/seller-dashboard/payouts");
    revalidatePath("/orders");
    revalidatePath("/admin/orders");
    revalidatePath("/admin");

    return {
      ok: true,
      message: result.orderDelivered
        ? "Item delivered. All items are now delivered — we asked the buyer to confirm."
        : "Item marked as delivered. The buyer can now see your deliverables.",
    };
  } catch (error) {
    return toActionError(error);
  }
}

// ---------------------------------------------------------------------------
// Request a payout
// ---------------------------------------------------------------------------

const payoutRequestSchema = z.object({
  amount: z.string().trim().min(1, "Enter the amount you want to withdraw."),
  note: z.string().trim().max(400, "Keep the note under 400 characters.").optional().default(""),
});

/** The account we send the seller's earnings to. */
export async function savePayoutAccountAction(_prevState: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireRole("SELLER", "/seller-dashboard/payouts");
    const input = parseInput(payoutAccountSchema, {
      provider: formData.get("provider") ?? "",
      accountName: formData.get("accountName") ?? "",
      accountNumber: formData.get("accountNumber") ?? "",
    });
    await savePayoutAccount({ id: session.id, role: session.role }, input);
    revalidatePath("/seller-dashboard", "layout");
    return { ok: true, message: "Your payout account is saved." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function requestPayoutAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("SELLER", "/seller-dashboard/payouts");

    const input = parseInput(payoutRequestSchema, {
      amount: formData.get("amount"),
      note: formData.get("note") ?? "",
    });

    const result = await requestPayout(
      { id: session.id, role: session.role },
      {
        amount: input.amount,
        note: input.note || undefined,
      },
    );

    revalidatePath("/seller-dashboard/payouts");
    revalidatePath("/seller-dashboard");
    revalidatePath("/admin/payouts");
    revalidatePath("/admin");

    return {
      ok: true,
      message: `Payout request ${result.payoutNumber} for ETB ${result.amount} submitted. Payouts are batched weekly.`,
    };
  } catch (error) {
    return toActionError(error);
  }
}

// ---------------------------------------------------------------------------
// Submit KYC documents
// ---------------------------------------------------------------------------

const kycSchema = z.object({
  legalName: z.string().trim().min(3, "Enter the full legal name shown on your ID.").max(160),
  idType: z.string().trim().min(1, "Choose the type of ID you are submitting."),
  idNumber: z.string().trim().min(4, "Enter a valid ID number.").max(60),
  documentFileId: z.string().trim().min(8, "Upload your ID document.").max(40),
  businessLicenseFileId: z
    .union([z.literal(""), z.string().trim().min(8).max(40)])
    .optional()
    .transform((value) => (value ? value : undefined)),
});

export async function submitKycAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("SELLER", "/seller-dashboard/verification");

    const input = parseInput(kycSchema, {
      legalName: formData.get("legalName"),
      idType: formData.get("idType"),
      idNumber: formData.get("idNumber"),
      documentFileId: formData.get("documentFileId"),
      businessLicenseFileId: formData.get("businessLicenseFileId") ?? "",
    });

    await submitKyc(
      { id: session.id, role: session.role },
      {
        legalName: input.legalName,
        idType: input.idType,
        idNumber: input.idNumber,
        documentFileId: input.documentFileId,
        businessLicenseFileId: input.businessLicenseFileId,
      },
    );

    revalidatePath("/seller-dashboard/verification");
    revalidatePath("/seller-dashboard/payouts");
    revalidatePath("/seller-dashboard");
    revalidatePath("/admin/sellers");
    revalidatePath("/admin");

    return {
      ok: true,
      message: "KYC documents submitted. Our team will review them shortly.",
    };
  } catch (error) {
    return toActionError(error);
  }
}
