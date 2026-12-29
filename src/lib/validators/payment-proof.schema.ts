import { z } from "zod";
import { manualPaymentFields } from "./checkout.schema";

/**
 * Submit (or re-submit, after a rejection) a manual payment proof for an order
 * that is waiting for payment. Used by the buyer order page.
 */
export const paymentProofSchema = z.object({
  orderId: z.string().trim().min(8).max(40),
  ...manualPaymentFields,
});

/** Admin decision on a pending manual payment proof. */
export const paymentReviewSchema = z
  .object({
    paymentId: z.string().trim().min(8).max(40),
    decision: z.enum(["APPROVE", "REJECT"]),
    reason: z.string().trim().max(1000).optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (data.decision === "REJECT" && data.reason.length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "Give the buyer a clear reason for rejecting this payment (at least 5 characters).",
      });
    }
  });

export type PaymentProofInput = z.output<typeof paymentProofSchema>;
export type PaymentReviewInput = z.output<typeof paymentReviewSchema>;
