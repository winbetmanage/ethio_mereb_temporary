"use server";
/**
 * Checkout Server Actions.
 *
 * Checkout is atomic: the order is created from the server-priced cart and the
 * first manual payment proof is attached in ONE database transaction. If the
 * proof is invalid nothing is persisted (the cart stays intact).
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { setFlash } from "@/lib/flash";
import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { checkoutSchema } from "@/lib/validators/checkout.schema";
import { paymentProofSchema } from "@/lib/validators/payment-proof.schema";
import { createOrderFromCart } from "@/server/services/order.service";
import { submitManualPayment } from "@/server/services/payment-manual.service";
import type { ActionState } from "@/types";
import { checkboxField, optionalString, parseInput, stringField, toActionError } from "./helpers";

/**
 * Place an order:
 *   validate → create order from cart (DB prices) → attach payment proof → redirect
 */
export async function placeOrderAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let orderId: string | null = null;

  try {
    const session = await requireRole("BUYER", "/checkout");

    const input = parseInput(checkoutSchema, {
      accountId: stringField(formData, "accountId"),
      transactionRef: stringField(formData, "transactionRef"),
      payerName: stringField(formData, "payerName"),
      receiptFileId: stringField(formData, "receiptFileId"),
      buyerNote: formData.get("buyerNote") ?? "",
      buyerPhone: optionalString(formData, "buyerPhone") ?? "",
      acceptTerms: checkboxField(formData, "acceptTerms"),
    });

    const created = await prisma.$transaction(async (tx) => {
      const order = await createOrderFromCart(
        session.id,
        {
          buyerNote: input.buyerNote || undefined,
          buyerPhone: input.buyerPhone,
        },
        tx,
      );

      await submitManualPayment(
        session.id,
        {
          orderId: order.id,
          accountId: input.accountId,
          transactionRef: input.transactionRef,
          payerName: input.payerName,
          receiptFileId: input.receiptFileId,
        },
        tx,
      );

      return order;
    });

    orderId = created.id;
    await setFlash("Order placed. We'll check your payment shortly.");
    revalidatePath("/orders");
    revalidatePath("/cart");
    revalidatePath("/checkout");
    revalidatePath("/admin/payments");
    revalidatePath("/admin");
  } catch (error) {
    return toActionError(error);
  }

  redirect(`/orders/${orderId}?placed=1`);
}

/**
 * Re-submit a manual payment proof for an order whose previous proof was
 * rejected (or that is still awaiting payment on the order page).
 */
export async function resubmitPaymentProofAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("BUYER", "/orders");

    const input = parseInput(paymentProofSchema, {
      orderId: formData.get("orderId"),
      accountId: stringField(formData, "accountId"),
      transactionRef: stringField(formData, "transactionRef"),
      payerName: stringField(formData, "payerName"),
      receiptFileId: stringField(formData, "receiptFileId"),
    });

    const result = await submitManualPayment(session.id, input);

    revalidatePath(`/orders/${result.orderId}`);
    revalidatePath("/orders");
    revalidatePath("/admin/payments");
    revalidatePath("/admin");

    return {
      ok: true,
      message: "Payment sent. We'll check it shortly.",
    };
  } catch (error) {
    return toActionError(error);
  }
}
