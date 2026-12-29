import { z } from "zod";
import { MARKETPLACE_RULES } from "@/config/marketplace";
import { optionalPhoneSchema } from "./auth.schema";

/** A blank transaction ID is fine when there is a screenshot. */
export const transactionRefSchema = z
  .string()
  .trim()
  .max(80, "This transaction ID is too long.")
  .regex(/^$|^[0-9A-Za-z\-_/]{4,}$/, "Enter the full transaction ID: only letters, numbers, - _ and /.")
  .optional()
  .default("");

/** Fields shared by checkout and sending a payment again later. */
export const manualPaymentFields = {
  accountId: z.string().trim().min(8, "Choose the account you paid to.").max(40),
  transactionRef: transactionRefSchema,
  payerName: z.string().trim().max(120, "Name is too long.").optional().default(""),
  receiptFileId: z.string().trim().max(40).optional().default(""),
};

/** Add-to-cart / wishlist mutations. */
export const addToCartSchema = z.object({
  productId: z.string().trim().min(8).max(40),
  quantity: z.coerce
    .number()
    .int()
    .min(MARKETPLACE_RULES.pricing.minQuantityPerItem)
    .max(MARKETPLACE_RULES.pricing.maxQuantityPerItem)
    .default(1),
});

export const updateCartItemSchema = z.object({
  cartItemId: z.string().trim().min(8).max(40),
  quantity: z.coerce
    .number()
    .int()
    .min(MARKETPLACE_RULES.pricing.minQuantityPerItem)
    .max(MARKETPLACE_RULES.pricing.maxQuantityPerItem),
});

export const removeCartItemSchema = z.object({
  cartItemId: z.string().trim().min(8).max(40),
});

/**
 * Checkout = create order from cart (server-priced) + submit the first manual
 * payment proof in one transaction.
 */
export const checkoutSchema = z.object({
  ...manualPaymentFields,
  buyerNote: z.string().trim().max(500, "Note must be 500 characters or fewer.").optional().default(""),
  buyerPhone: optionalPhoneSchema,
  acceptTerms: z.literal(true, {
    errorMap: () => ({ message: "Please confirm the order and accept the Terms and Refund Policy." }),
  }),
});

export type CheckoutInput = z.output<typeof checkoutSchema>;
export type AddToCartInput = z.output<typeof addToCartSchema>;
