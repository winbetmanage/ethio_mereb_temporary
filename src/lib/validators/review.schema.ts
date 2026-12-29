import { z } from "zod";
import { MARKETPLACE_RULES } from "@/config/marketplace";

/** Verified buyer review of a completed order item (1–5 stars). */
export const reviewSchema = z.object({
  orderItemId: z.string().trim().min(8).max(40),
  rating: z.coerce
    .number()
    .int()
    .min(MARKETPLACE_RULES.reviews.minRating, "Choose a rating between 1 and 5 stars.")
    .max(MARKETPLACE_RULES.reviews.maxRating, "Choose a rating between 1 and 5 stars."),
  title: z.string().trim().max(100, "Keep the title under 100 characters.").optional().default(""),
  comment: z
    .string()
    .trim()
    .max(1500, "Keep your review under 1500 characters.")
    .optional()
    .default(""),
});

export type ReviewInput = z.output<typeof reviewSchema>;
