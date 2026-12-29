/**
 * Verified order reviews.
 *
 * Only the buyer of a COMPLETED order (escrow released) may review each order
 * item once. Ratings (1–5) are aggregated onto the product and the seller
 * profile in the same transaction as the review insert.
 */
import type { Prisma } from "@prisma/client";
import { MARKETPLACE_RULES } from "@/config/marketplace";
import { prisma } from "@/lib/db/prisma";
import { Decimal, toDecimal } from "@/lib/utils/money";
import type { ReviewInput } from "@/lib/validators/review.schema";
import { DomainError } from "@/types";
import { AUDIT_ACTIONS, writeAuditLog } from "./audit.service";

/** Average rating rounded HALF_UP to 2 decimals as a Decimal(3,2) string. */
function ratingAverage(value: number | null | undefined): string {
  return toDecimal(value ?? 0).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}

/** Recalculate product + seller rating aggregates from published reviews. */
async function recomputeRatingAggregates(
  tx: Prisma.TransactionClient,
  productId: string,
  sellerId: string,
): Promise<void> {
  const productAgg = await tx.review.aggregate({
    where: { productId, isPublished: true },
    _avg: { rating: true },
    _count: { _all: true },
  });
  await tx.product.update({
    where: { id: productId },
    data: {
      ratingAvg: ratingAverage(productAgg._avg.rating),
      ratingCount: productAgg._count._all,
    },
  });

  const sellerAgg = await tx.review.aggregate({
    where: { sellerId, isPublished: true },
    _avg: { rating: true },
    _count: { _all: true },
  });
  await tx.sellerProfile.update({
    where: { id: sellerId },
    data: {
      ratingAvg: ratingAverage(sellerAgg._avg.rating),
      ratingCount: sellerAgg._count._all,
    },
  });
}

/** Create a verified-buyer review for one completed order item. */
export async function createOrderReview(
  buyerId: string,
  input: ReviewInput,
): Promise<{ reviewId: string }> {
  const rating = Math.trunc(input.rating);
  if (rating < MARKETPLACE_RULES.reviews.minRating || rating > MARKETPLACE_RULES.reviews.maxRating) {
    throw new DomainError("VALIDATION", "Choose a rating between 1 and 5 stars.", {
      rating: ["Choose a rating between 1 and 5 stars."],
    });
  }

  return prisma.$transaction(async (tx) => {
    const item = await tx.orderItem.findUnique({
      where: { id: input.orderItemId },
      include: {
        order: { select: { id: true, orderNumber: true, buyerId: true, status: true } },
        review: { select: { id: true } },
      },
    });

    if (!item || item.order.buyerId !== buyerId) {
      throw new DomainError("NOT_FOUND", "Order item not found.");
    }
    if (item.order.status !== "COMPLETED") {
      throw new DomainError(
        "INVALID_STATE",
        "You can review this order once it is completed and escrow has been released.",
      );
    }
    if (item.review) {
      throw new DomainError("CONFLICT", "You have already reviewed this item.");
    }

    const review = await tx.review.create({
      data: {
        orderItemId: item.id,
        orderId: item.orderId,
        productId: item.productId,
        buyerId,
        sellerId: item.sellerId,
        rating,
        title: input.title?.trim() || null,
        comment: input.comment?.trim() || null,
        isPublished: true,
      },
      select: { id: true },
    });

    await recomputeRatingAggregates(tx, item.productId, item.sellerId);

    await writeAuditLog(
      {
        actor: { id: buyerId, role: "BUYER" },
        action: AUDIT_ACTIONS.reviewCreated,
        entityType: "Review",
        entityId: review.id,
        summary: `Left a ${rating}-star review for "${item.titleSnapshot}" (order ${item.order.orderNumber})`,
        metadata: {
          reviewId: review.id,
          orderId: item.orderId,
          orderItemId: item.id,
          productId: item.productId,
          sellerId: item.sellerId,
          rating,
        },
      },
      tx,
    );

    return { reviewId: review.id };
  });
}
