import { z } from "zod";
import { CATEGORY_SLUGS, isCategorySlug } from "@/config/categories";
import { MARKETPLACE_RULES, PRODUCT_TYPES, PRODUCT_TYPE_VALUES } from "@/config/marketplace";
import { isUploadedCover } from "@/lib/utils/cover";

const moneyField = z
  .string()
  .trim()
  .regex(/^\d{1,7}(\.\d{1,2})?$/, "Enter an amount like 1200 or 1200.50.");

/** "" | null | undefined → null, otherwise a bounded integer. */
function optionalInt(min: number, max: number, message?: string) {
  return z.preprocess(
    (value) => (value === "" || value === undefined ? null : value),
    z.coerce
      .number({ invalid_type_error: "Enter a whole number." })
      .int("Enter a whole number.")
      .min(min, message ?? `Must be at least ${min}.`)
      .max(max, message ?? `Must be at most ${max}.`)
      .nullable(),
  );
}

const productCoreSchema = z.object({
  title: z.string().trim().min(6, "Title must be at least 6 characters.").max(120, "Title must be 120 characters or fewer."),
  shortDescription: z.string().trim().max(280, "Subtitle must be 280 characters or fewer.").optional().default(""),
  description: z.string().trim().max(20000, "Description is too long.").optional().default(""),
  categorySlug: z.enum(CATEGORY_SLUGS, {
    errorMap: () => ({ message: "Choose a primary category." }),
  }),
  type: z.enum(PRODUCT_TYPE_VALUES, {
    errorMap: () => ({ message: "Choose a product type." }),
  }),
  price: moneyField,
  compareAtPrice: z.union([z.literal(""), moneyField]).optional().default(""),
  imageUrls: z
    .array(
      z
        .string()
        .trim()
        .max(1000)
        .refine(
          (url) => isUploadedCover(url) || (url.startsWith("https://") && URL.canParse(url)),
          "Picture links must start with https://.",
        ),
    )
    .max(6, "Add up to 6 images.")
    .optional()
    .default([]),
  // Conditional scope fields (service / website / preorder packs)
  deliveryDays: optionalInt(1, 180, "Delivery time must be between 1 and 180 days."),
  revisionsIncluded: optionalInt(0, 30, "Revisions must be between 0 and 30."),
  scopeSummary: z.string().trim().max(4000).optional().default(""),
  deliverables: z
    .array(z.string().trim().min(1).max(160))
    .max(20, "List up to 20 deliverables.")
    .optional()
    .default([]),
  buyerRequirements: z.string().trim().max(3000).optional().default(""),
  supportPeriodDays: optionalInt(0, 365, "Support period must be between 0 and 365 days."),
  websitePages: optionalInt(1, 100, "Page count must be between 1 and 100."),
  websiteFeatures: z
    .array(z.string().trim().min(1).max(120))
    .max(24, "List up to 24 website features.")
    .optional()
    .default([]),
  preorderReleaseDate: z.string().trim().max(20).optional().default(""), // YYYY-MM-DD
  // Already-uploaded private files (POST /api/upload with purpose PRODUCT_FILE)
  files: z
    .array(
      z.object({
        fileId: z.string().trim().min(8).max(40),
        title: z.string().trim().max(120).optional().default(""),
      }),
    )
    .max(20, "Attach up to 20 files.")
    .optional()
    .default([]),
});

function addIssue(ctx: z.RefinementCtx, path: (string | number)[], message: string) {
  ctx.addIssue({ code: z.ZodIssueCode.custom, path, message });
}

/** Cross-field rules that depend on the selected product type and submit intent. */
function refineProduct(
  product: z.output<typeof productCoreSchema>,
  submit: boolean,
  ctx: z.RefinementCtx,
) {
  const priceNumber = Number(product.price);
  if (Number.isFinite(priceNumber)) {
    if (priceNumber < MARKETPLACE_RULES.pricing.minProductPriceEtb) {
      addIssue(ctx, ["product", "price"], `Minimum product price is ETB ${MARKETPLACE_RULES.pricing.minProductPriceEtb}.`);
    }
    if (priceNumber > MARKETPLACE_RULES.pricing.maxProductPriceEtb) {
      addIssue(ctx, ["product", "price"], `Maximum product price is ETB ${MARKETPLACE_RULES.pricing.maxProductPriceEtb.toLocaleString("en-US")}.`);
    }
  }
  if (product.compareAtPrice) {
    const compareNumber = Number(product.compareAtPrice);
    if (Number.isFinite(compareNumber) && Number.isFinite(priceNumber) && compareNumber <= priceNumber) {
      addIssue(ctx, ["product", "compareAtPrice"], "Compare-at price must be higher than the selling price.");
    }
  }

  // Drafts only need the basics above. Everything below is required to submit for review.
  if (!submit) return;

  if (product.description.length < 40) {
    addIssue(ctx, ["product", "description"], "Describe your product in at least 40 characters before submitting for review.");
  }
  if (product.imageUrls.length < 1) {
    addIssue(ctx, ["product", "imageUrls"], "Add a front cover before submitting for review.");
  }

  const typeConfig = PRODUCT_TYPES.find((item) => item.value === product.type);
  if (!typeConfig) return;

  if (typeConfig.requiresProductFiles && product.files.length < 1) {
    addIssue(ctx, ["product", "files"], "Upload at least one product file for buyers to download.");
  }

  if (typeConfig.requiresScope) {
    if (product.deliveryDays === null) {
      addIssue(ctx, ["product", "deliveryDays"], "Tell buyers how many days delivery takes.");
    }
    if (product.scopeSummary.length < 30) {
      addIssue(ctx, ["product", "scopeSummary"], "Summarise exactly what is included in this fixed scope (at least 30 characters).");
    }
    if (product.deliverables.length < 1) {
      addIssue(ctx, ["product", "deliverables"], "List at least one deliverable.");
    }
  }

  if (product.type === "SERVICE_PACK" && product.revisionsIncluded === null) {
    addIssue(ctx, ["product", "revisionsIncluded"], "State how many revisions are included (0 if none).");
  }

  if (product.type === "WEBSITE_PACK") {
    if (product.websitePages === null) {
      addIssue(ctx, ["product", "websitePages"], "Enter how many pages the website pack includes.");
    }
    if (product.websiteFeatures.length < 1) {
      addIssue(ctx, ["product", "websiteFeatures"], "List at least one website feature.");
    }
  }

  if (product.type === "PREORDER") {
    const releaseDate = product.preorderReleaseDate ? new Date(`${product.preorderReleaseDate}T00:00:00.000Z`) : null;
    if (!releaseDate || Number.isNaN(releaseDate.getTime())) {
      addIssue(ctx, ["product", "preorderReleaseDate"], "Choose the release date for this preorder.");
    } else {
      const todayUtc = new Date();
      todayUtc.setUTCHours(0, 0, 0, 0);
      if (releaseDate.getTime() < todayUtc.getTime()) {
        addIssue(ctx, ["product", "preorderReleaseDate"], "The release date must be today or in the future.");
      }
    }
  }
}

/** Full mutation payload for seller-product.actions (sent as a JSON string field). */
export const productPayloadSchema = z
  .object({
    productId: z.string().trim().min(8).max(40).optional(),
    submit: z.boolean().default(false),
    product: productCoreSchema,
  })
  .superRefine((data, ctx) => refineProduct(data.product, data.submit, ctx));

export type ProductCoreInput = z.output<typeof productCoreSchema>;
export type ProductPayload = z.output<typeof productPayloadSchema>;

/** Payload shape for admin product moderation. */
export const productDecisionSchema = z
  .object({
    productId: z.string().min(8),
    decision: z.enum(["APPROVE", "REJECT", "REQUEST_CHANGES"]),
    notes: z.string().trim().max(2000).optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (data.decision !== "APPROVE" && data.notes.length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["notes"],
        message: "Explain the reason so the seller knows what to fix (at least 5 characters).",
      });
    }
  });

/** Kept for quick form-level checks in the UI (uses the same slug list as the DB seed). */
export const productCategorySlugs = CATEGORY_SLUGS;
export { isCategorySlug };
