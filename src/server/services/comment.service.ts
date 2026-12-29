/**
 * Public comments on a product's page.
 *
 * Any signed-in user can comment while the product is live. Only the person who
 * wrote a comment, or an admin, can delete it: the seller of the product cannot.
 */
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { CommentInput } from "@/lib/validators/comment.schema";
import { PUBLIC_PRODUCT_WHERE } from "@/server/queries/catalog.queries";
import { DomainError } from "@/types";
import { AUDIT_ACTIONS, writeAuditLog } from "./audit.service";

interface CommentActor {
  id: string;
  role: UserRole;
}

const MAX_COMMENTS_PER_MINUTE = 5;

export async function addProductComment(actor: CommentActor, input: CommentInput): Promise<{ slug: string }> {
  const [product, recent] = await Promise.all([
    prisma.product.findFirst({
      where: { ...PUBLIC_PRODUCT_WHERE, id: input.productId },
      select: { id: true, slug: true },
    }),
    prisma.productComment.count({
      where: { userId: actor.id, createdAt: { gte: new Date(Date.now() - 60_000) } },
    }),
  ]);
  if (!product) throw new DomainError("NOT_FOUND", "This product is no longer available.");
  if (recent >= MAX_COMMENTS_PER_MINUTE) {
    throw new DomainError("RATE_LIMITED", "You are commenting very quickly. Wait a minute and try again.");
  }

  await prisma.productComment.create({
    data: { productId: product.id, userId: actor.id, body: input.body },
  });
  return { slug: product.slug };
}

export async function deleteProductComment(actor: CommentActor, commentId: string): Promise<{ slug: string }> {
  return prisma.$transaction(async (tx) => {
    const comment = await tx.productComment.findUnique({
      where: { id: commentId },
      include: { product: { select: { slug: true, title: true } } },
    });
    if (!comment) throw new DomainError("NOT_FOUND", "This comment was already deleted.");

    const isWriter = comment.userId === actor.id;
    if (!isWriter && actor.role !== "ADMIN") {
      throw new DomainError("FORBIDDEN", "Only the person who wrote this comment or an admin can delete it.");
    }

    // deleteMany: a second click at the same moment finds nothing instead of failing.
    const { count } = await tx.productComment.deleteMany({ where: { id: comment.id } });
    if (count === 0) throw new DomainError("NOT_FOUND", "This comment was already deleted.");

    await writeAuditLog(
      {
        actor,
        action: AUDIT_ACTIONS.commentDeleted,
        entityType: "ProductComment",
        entityId: comment.id,
        summary: `${isWriter ? "Deleted their own comment" : "Admin deleted a comment"} on "${comment.product.title}"`,
        metadata: {
          productId: comment.productId,
          writerId: comment.userId,
          // Kept only when an admin removes someone else's words, so the decision can be checked later.
          ...(isWriter ? {} : { body: comment.body }),
        },
      },
      tx,
    );
    return { slug: comment.product.slug };
  });
}
