/**
 * Product submission & moderation workflow.
 *
 * Sellers create or edit products as DRAFT or submit them for review
 * (PENDING_REVIEW). Only admins can move a product to APPROVED (live on the
 * storefront), REJECTED or CHANGES_REQUESTED. Editing a live product takes it
 * offline until it is re-approved. Changing only the cover does not.
 */
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { PRODUCT_TYPES } from "@/config/marketplace";
import { prisma } from "@/lib/db/prisma";
import type { ProductPayload } from "@/lib/validators/product.schema";
import { DomainError, type ProductStatus, type UserRole } from "@/types";
import { parseCoverUrl } from "@/lib/utils/cover";
import { AUDIT_ACTIONS, writeAuditLog } from "./audit.service";
import { removeUnusedCovers } from "./cover.service";

export type ProductDecision = "APPROVE" | "REJECT" | "REQUEST_CHANGES";

// ---------------------------------------------------------------------------
// Slugs
// ---------------------------------------------------------------------------

/** URL-safe slug from a product title (ASCII); falls back to a random token. */
export function slugifyTitle(input: string): string {
  const base = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  return base.length >= 3 ? base : `product-${randomBytes(3).toString("hex")}`;
}

async function generateUniqueSlug(tx: Prisma.TransactionClient, title: string): Promise<string> {
  const base = slugifyTitle(title);
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}-${randomBytes(2).toString("hex")}`;
    const existing = await tx.product.findUnique({ where: { slug: candidate }, select: { id: true } });
    if (!existing) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

// ---------------------------------------------------------------------------
// Seller: create / edit / submit
// ---------------------------------------------------------------------------

export interface SubmitProductResult {
  productId: string;
  slug: string;
  status: ProductStatus;
}

type ProductContent = Omit<Prisma.ProductCreateInput, "seller" | "category" | "slug" | "status" | "images" | "files">;

/** Map validated payload fields to persisted columns, applying scope rules per type. */
function buildProductContent(payload: ProductPayload): ProductContent {
  const { product } = payload;
  const typeConfig = PRODUCT_TYPES.find((item) => item.value === product.type);
  const needsScope = typeConfig?.requiresScope ?? false;
  const isWebsite = product.type === "WEBSITE_PACK";
  const isPreorder = product.type === "PREORDER";

  const releaseDate =
    isPreorder && product.preorderReleaseDate
      ? new Date(`${product.preorderReleaseDate}T00:00:00.000Z`)
      : null;

  return {
    type: product.type,
    title: product.title,
    shortDescription: product.shortDescription || null,
    description: product.description,
    price: product.price,
    compareAtPrice: product.compareAtPrice || null,
    // Service / website / preorder scope fields — nulled out for plain downloads.
    deliveryDays: needsScope ? product.deliveryDays : null,
    revisionsIncluded: needsScope ? product.revisionsIncluded : null,
    scopeSummary: needsScope ? product.scopeSummary || null : null,
    deliverables:
      needsScope && product.deliverables.length > 0 ? product.deliverables : Prisma.DbNull,
    buyerRequirements: needsScope ? product.buyerRequirements || null : null,
    supportPeriodDays: needsScope ? product.supportPeriodDays : null,
    websitePages: isWebsite ? product.websitePages : null,
    websiteFeatures:
      isWebsite && product.websiteFeatures.length > 0 ? product.websiteFeatures : Prisma.DbNull,
    preorderReleaseDate: releaseDate,
  };
}

/**
 * Create a product (no productId) or update an existing one owned by the seller.
 * `submit: true` sends it to PENDING_REVIEW; `submit: false` saves a DRAFT.
 */
export async function submitProduct(
  actor: { id: string; role: UserRole },
  payload: ProductPayload,
): Promise<SubmitProductResult> {
  let replacedImages: string[] = [];
  const result = await prisma.$transaction(async (tx) => {
    const seller = await tx.sellerProfile.findUnique({
      where: { userId: actor.id },
      select: { id: true, status: true },
    });
    if (!seller) {
      throw new DomainError("FORBIDDEN", "Complete your seller application before adding products.");
    }
    if (seller.status !== "APPROVED") {
      throw new DomainError("FORBIDDEN", "Your seller account is not approved yet.");
    }

    const { product } = payload;
    for (const url of product.imageUrls) assertOwnCover(url, seller.id);

    const category = await tx.category.findUnique({
      where: { slug: product.categorySlug },
      select: { id: true, isActive: true },
    });
    if (!category || !category.isActive) {
      throw new DomainError("VALIDATION", "Choose an active primary category.", {
        categorySlug: ["Choose a valid category."],
      });
    }

    // De-duplicate attached files while preserving order.
    const seenFileIds = new Set<string>();
    const desiredFiles = product.files.filter((file) => {
      if (seenFileIds.has(file.fileId)) return false;
      seenFileIds.add(file.fileId);
      return true;
    });

    const assets =
      desiredFiles.length > 0
        ? await tx.fileAsset.findMany({ where: { id: { in: desiredFiles.map((file) => file.fileId) } } })
        : [];
    const assetById = new Map(assets.map((asset) => [asset.id, asset]));

    for (const file of desiredFiles) {
      const asset = assetById.get(file.fileId);
      if (!asset || asset.purpose !== "PRODUCT_FILE" || asset.uploadedById !== actor.id) {
        throw new DomainError("VALIDATION", "One or more product files are invalid. Please upload them again.", {
          files: ["Re-upload the product files."],
        });
      }
    }

    const buildFileRows = (filesToCreate: typeof desiredFiles) =>
      filesToCreate.map((file) => {
        const asset = assetById.get(file.fileId);
        return {
          fileId: file.fileId,
          title: (file.title || asset?.fileName || "Download").slice(0, 160),
          isPrimary: desiredFiles[0]?.fileId === file.fileId,
          version: 1,
        };
      });

    const content = buildProductContent(payload);
    const now = new Date();

    // ---------- Create ----------
    if (!payload.productId) {
      const slug = await generateUniqueSlug(tx, product.title);
      const status: ProductStatus = payload.submit ? "PENDING_REVIEW" : "DRAFT";

      const created = await tx.product.create({
        data: {
          ...content,
          seller: { connect: { id: seller.id } },
          category: { connect: { id: category.id } },
          slug,
          status,
          submittedAt: payload.submit ? now : null,
          images: {
            create: product.imageUrls.map((url, index) => ({
              url,
              alt: product.title,
              sortOrder: index,
            })),
          },
          files: { create: buildFileRows(desiredFiles) },
        },
        select: { id: true, slug: true, status: true },
      });

      await writeAuditLog(
        {
          actor: { id: actor.id, role: actor.role },
          action: payload.submit ? AUDIT_ACTIONS.productSubmitted : AUDIT_ACTIONS.productDraftSaved,
          entityType: "Product",
          entityId: created.id,
          summary: payload.submit
            ? `Submitted "${product.title}" for review`
            : `Saved draft "${product.title}"`,
          metadata: {
            productId: created.id,
            slug: created.slug,
            status: created.status,
            type: product.type,
            price: product.price,
            sellerId: seller.id,
          },
        },
        tx,
      );

      return { productId: created.id, slug: created.slug, status: created.status };
    }

    // ---------- Update ----------
    const existing = await tx.product.findUnique({
      where: { id: payload.productId },
      include: { files: { select: { fileId: true } }, images: { select: { url: true } } },
    });
    if (!existing || existing.sellerId !== seller.id) {
      throw new DomainError("NOT_FOUND", "Product not found.");
    }
    if (existing.status === "SUSPENDED") {
      throw new DomainError("FORBIDDEN", "This product is suspended. Contact support before editing it.");
    }
    if (existing.status === "ARCHIVED") {
      throw new DomainError("INVALID_STATE", "This product is archived and cannot be edited.");
    }

    // Editing a live product always takes it offline until re-approved.
    const nextStatus: ProductStatus = payload.submit
      ? "PENDING_REVIEW"
      : existing.status === "PENDING_REVIEW"
        ? "PENDING_REVIEW"
        : "DRAFT";

    replacedImages = existing.images.map((image) => image.url).filter((url) => !product.imageUrls.includes(url));

    const keepFileIds = desiredFiles.map((file) => file.fileId);
    const existingFileIds = new Set(existing.files.map((file) => file.fileId));
    const filesToCreate = desiredFiles.filter((file) => !existingFileIds.has(file.fileId));

    await tx.product.update({
      where: { id: existing.id },
      data: {
        ...content,
        status: nextStatus,
        submittedAt: payload.submit
          ? now
          : nextStatus === "PENDING_REVIEW"
            ? existing.submittedAt
            : null,
        ...(payload.submit
          ? { reviewedBy: { disconnect: true }, reviewedAt: null, reviewNotes: null }
          : {}),
        images: {
          deleteMany: {},
          create: product.imageUrls.map((url, index) => ({
            url,
            alt: product.title,
            sortOrder: index,
          })),
        },
        files: {
          deleteMany: { fileId: { notIn: keepFileIds } },
          create: buildFileRows(filesToCreate),
        },
      },
    });

    // Keep the primary file flag consistent when the first file changed.
    const primaryFileId = keepFileIds[0] ?? null;
    if (primaryFileId) {
      await tx.productFile.updateMany({
        where: { productId: existing.id, fileId: primaryFileId },
        data: { isPrimary: true },
      });
      await tx.productFile.updateMany({
        where: { productId: existing.id, fileId: { not: primaryFileId } },
        data: { isPrimary: false },
      });
    }

    await writeAuditLog(
      {
        actor: { id: actor.id, role: actor.role },
        action: payload.submit ? AUDIT_ACTIONS.productSubmitted : AUDIT_ACTIONS.productDraftSaved,
        entityType: "Product",
        entityId: existing.id,
        summary: payload.submit
          ? `Resubmitted "${product.title}" for review`
          : `Saved changes to "${product.title}" as ${nextStatus}`,
        metadata: {
          productId: existing.id,
          previousStatus: existing.status,
          status: nextStatus,
          type: product.type,
          price: product.price,
          sellerId: seller.id,
        },
      },
      tx,
    );

    return { productId: existing.id, slug: existing.slug, status: nextStatus };
  });

  await removeUnusedCovers(replacedImages);
  return result;
}

/** A seller may only use covers they uploaded themselves. */
function assertOwnCover(url: string, sellerId: string): void {
  const cover = parseCoverUrl(url);
  if (cover && cover.sellerId !== sellerId) {
    throw new DomainError("VALIDATION", "Please upload the cover again.", { imageUrls: ["Upload the cover again."] });
  }
}

/** Replace only the front cover. The product keeps its status, so a live one stays live. */
export async function updateProductCover(
  actor: { id: string; role: UserRole },
  input: { productId: string; url: string },
): Promise<{ slug: string }> {
  const { slug, previous } = await prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({
      where: { id: input.productId },
      select: {
        id: true,
        slug: true,
        title: true,
        status: true,
        seller: { select: { id: true, userId: true, status: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1, select: { id: true, url: true } },
      },
    });
    if (!product || product.seller.userId !== actor.id) throw new DomainError("NOT_FOUND", "Product not found.");
    if (product.seller.status !== "APPROVED") {
      throw new DomainError("FORBIDDEN", "Your seller account is not approved yet.");
    }
    if (product.status === "SUSPENDED" || product.status === "ARCHIVED") {
      throw new DomainError("INVALID_STATE", "The cover of this product can't be changed.");
    }
    if (!parseCoverUrl(input.url)) throw new DomainError("VALIDATION", "Please upload the cover again.");
    assertOwnCover(input.url, product.seller.id);

    const current = product.images[0];
    await tx.product.update({
      where: { id: product.id },
      data: {
        images: current
          ? { update: { where: { id: current.id }, data: { url: input.url, alt: product.title } } }
          : { create: { url: input.url, alt: product.title, sortOrder: 0 } },
      },
    });
    await writeAuditLog(
      {
        actor,
        action: AUDIT_ACTIONS.productCoverUpdated,
        entityType: "Product",
        entityId: product.id,
        summary: `Changed the cover of "${product.title}"`,
        metadata: { productId: product.id, sellerId: product.seller.id, status: product.status, cover: input.url },
      },
      tx,
    );
    return { slug: product.slug, previous: current?.url };
  });

  if (previous && previous !== input.url) await removeUnusedCovers([previous]);
  return { slug };
}

// ---------------------------------------------------------------------------
// Admin: approve / reject / request changes
// ---------------------------------------------------------------------------

export interface ReviewProductInput {
  productId: string;
  decision: ProductDecision;
  notes?: string;
}

export async function reviewProduct(
  adminId: string,
  input: ReviewProductInput,
): Promise<{ productId: string; status: ProductStatus }> {
  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({
      where: { id: input.productId },
      select: {
        id: true,
        title: true,
        status: true,
        sellerId: true,
        publishedAt: true,
      },
    });

    if (!product) throw new DomainError("NOT_FOUND", "Product not found.");
    if (product.status !== "PENDING_REVIEW") {
      throw new DomainError("INVALID_STATE", "This product is not awaiting review.");
    }

    const notes = input.notes?.trim() ?? "";
    if (input.decision !== "APPROVE" && notes.length < 5) {
      throw new DomainError("VALIDATION", "Explain the reason so the seller knows what to fix (at least 5 characters).", {
        notes: ["Add a short note for the seller."],
      });
    }

    const now = new Date();
    let nextStatus: ProductStatus;
    let action: string;
    let summary: string;

    if (input.decision === "APPROVE") {
      nextStatus = "APPROVED";
      action = AUDIT_ACTIONS.productApproved;
      summary = `Approved "${product.title}" — now live on the storefront`;
    } else if (input.decision === "REJECT") {
      nextStatus = "REJECTED";
      action = AUDIT_ACTIONS.productRejected;
      summary = `Rejected "${product.title}"`;
    } else {
      nextStatus = "CHANGES_REQUESTED";
      action = AUDIT_ACTIONS.productChangesRequested;
      summary = `Requested changes to "${product.title}"`;
    }

    await tx.product.update({
      where: { id: product.id },
      data: {
        status: nextStatus,
        reviewedById: adminId,
        reviewedAt: now,
        reviewNotes: notes || null,
        ...(input.decision === "APPROVE" ? { publishedAt: product.publishedAt ?? now } : {}),
      },
    });

    await writeAuditLog(
      {
        actor: { id: adminId, role: "ADMIN" },
        action,
        entityType: "Product",
        entityId: product.id,
        summary,
        metadata: {
          productId: product.id,
          sellerId: product.sellerId,
          decision: input.decision,
          previousStatus: product.status,
          status: nextStatus,
          notes,
        },
      },
      tx,
    );

    return { productId: product.id, status: nextStatus };
  });
}
