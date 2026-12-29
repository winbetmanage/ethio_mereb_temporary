import { z } from "zod";

export const disputeReasonSchema = z.enum(
  [
    "ITEM_NOT_DELIVERED",
    "NOT_AS_DESCRIBED",
    "UNAUTHORIZED_OR_DUPLICATE_PAYMENT",
    "SERVICE_INCOMPLETE",
    "OTHER",
  ],
  { errorMap: () => ({ message: "Choose the reason that best describes the problem." }) },
);

const isEmail = (value: string) => z.string().email().safeParse(value).success;
const isPhone = (value: string) => /^\+?[0-9 ()-]+$/.test(value) && value.replace(/\D/g, "").length >= 9;

/** Buyer asks for a refund on a paid or delivered order (freezes escrow). */
export const openDisputeSchema = z.object({
  orderId: z.string().trim().min(8).max(40),
  reason: disputeReasonSchema,
  description: z
    .string()
    .trim()
    .min(20, "Explain the reason in at least 20 characters.")
    .max(3000, "Keep the description under 3000 characters."),
  contact: z
    .string()
    .trim()
    .max(160, "This is too long.")
    .refine((value) => isEmail(value) || isPhone(value), "Enter a phone number or email where we can reach you."),
  evidenceFileId: z
    .union([z.literal(""), z.string().trim().min(8).max(40)])
    .optional()
    .transform((value) => (value ? value : undefined)),
});

/** Admin decides a refund request: refund the buyer or pay the seller. */
export const resolveDisputeSchema = z.object({
  disputeId: z.string().trim().min(8).max(40),
  resolution: z.enum(["REFUND_BUYER", "RELEASE_SELLER"], {
    errorMap: () => ({ message: "Choose whether to refund the buyer or release funds to the seller." }),
  }),
  notes: z
    .string()
    .trim()
    .min(10, "Explain the resolution decision (at least 10 characters).")
    .max(2000, "Keep the resolution notes under 2000 characters."),
});

export type OpenDisputeInput = z.output<typeof openDisputeSchema>;
export type ResolveDisputeInput = z.output<typeof resolveDisputeSchema>;
