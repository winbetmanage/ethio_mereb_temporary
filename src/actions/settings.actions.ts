"use server";
/** Admin settings: escrow time, commission, payment accounts and payout account types. */
import { revalidatePath, revalidateTag } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { formatDuration } from "@/lib/utils/duration";
import {
  commissionSettingsSchema,
  escrowSettingsSchema,
  paymentAccountSchema,
  payoutTypeSchema,
} from "@/lib/validators/settings.schema";
import {
  SETTINGS_TAG,
  changePayoutType,
  deletePaymentAccount,
  saveCommission,
  saveEscrowHours,
  savePaymentAccount,
  setPaymentAccountVisibility,
} from "@/server/services/settings.service";
import type { ActionState } from "@/types";
import { checkboxField, optionalString, parseInput, stringField, toActionError } from "./helpers";

const PAGE = "/admin/settings";

/** Every page that shows a rate, the escrow time or an account picks up the change. */
function refreshPages() {
  revalidateTag(SETTINGS_TAG);
  revalidatePath("/", "layout");
}

export async function saveEscrowSettingsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireRole("ADMIN", PAGE);
    const { holdHours } = parseInput(escrowSettingsSchema, { holdHours: stringField(formData, "holdHours") });
    await saveEscrowHours(session.id, holdHours);
    refreshPages();
    return { ok: true, message: `Escrow time saved: ${formatDuration(holdHours)}.` };
  } catch (error) {
    return toActionError(error);
  }
}

export async function saveCommissionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireRole("ADMIN", PAGE);
    const standardPercent = stringField(formData, "standardPercent");
    const input = parseInput(commissionSettingsSchema, {
      standardPercent,
      // Switched off = new sellers pay the same as everyone.
      newSellerPercent: checkboxField(formData, "newSellerDiscount")
        ? stringField(formData, "newSellerPercent")
        : standardPercent,
    });
    await saveCommission(session.id, {
      standardRate: Math.round(input.standardPercent * 100) / 10_000,
      newSellerRate: Math.round(input.newSellerPercent * 100) / 10_000,
    });
    refreshPages();
    return { ok: true, message: `Commission saved: ${input.standardPercent}%.` };
  } catch (error) {
    return toActionError(error);
  }
}

export async function savePaymentAccountAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireRole("ADMIN", PAGE);
    const input = parseInput(paymentAccountSchema, {
      id: optionalString(formData, "id"),
      provider: stringField(formData, "provider"),
      accountName: stringField(formData, "accountName"),
      accountNumber: stringField(formData, "accountNumber"),
      isVisible: checkboxField(formData, "isVisible") ?? false,
    });
    await savePaymentAccount(session.id, input);
    refreshPages();
    return { ok: true, message: input.id ? "Account saved." : "Account added." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function setPaymentAccountVisibilityAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireRole("ADMIN", PAGE);
    const visible = stringField(formData, "visible") === "true";
    await setPaymentAccountVisibility(session.id, stringField(formData, "id"), visible);
    refreshPages();
    return { ok: true, message: visible ? "Buyers can see this account now." : "This account is hidden from buyers." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deletePaymentAccountAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireRole("ADMIN", PAGE);
    await deletePaymentAccount(session.id, stringField(formData, "id"));
    refreshPages();
    return { ok: true, message: "Account deleted." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Add or remove an account type sellers can choose for their payouts. */
export async function changePayoutTypeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const session = await requireRole("ADMIN", PAGE);
    const input = parseInput(payoutTypeSchema, {
      change: stringField(formData, "change"),
      name: stringField(formData, "name"),
    });
    await changePayoutType(session.id, input.change, input.name);
    refreshPages();
    return {
      ok: true,
      message: input.change === "add" ? `Sellers can choose ${input.name} now.` : `${input.name} removed from the list.`,
    };
  } catch (error) {
    return toActionError(error);
  }
}
