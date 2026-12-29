import { z } from "zod";

export const COMMENT_MAX_LENGTH = 1000;

export const commentSchema = z.object({
  productId: z.string().trim().min(8).max(40),
  body: z
    .string()
    // Browsers send line breaks as \r\n; count them once, like the form does.
    .transform((value) => value.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim())
    .pipe(
      z
        .string()
        .min(2, "Write your comment first.")
        .max(COMMENT_MAX_LENGTH, `Keep your comment under ${COMMENT_MAX_LENGTH} characters.`),
    ),
});

export type CommentInput = z.output<typeof commentSchema>;
