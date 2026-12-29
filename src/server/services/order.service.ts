/**
 * Order + cart domain service.
 *
 * Checkout is always server-priced: the client never sends prices. Prices,
 * commission rates and totals are read from the database inside the same
 * transaction that creates the order, and the cart is cleared atomically.
 */
import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { MARKETPLACE_RULES } from "@/config/marketplace";
import { prisma } from "@/lib/db/prisma";
import { toMoneyString, toRateString } from "@/lib/utils/money";
import { calculateOrderTotals } from "@/lib/utils/pricing";
import type { AddToCartInput } from "@/lib/validators/checkout.schema";
import { DomainError, type OrderStatus } from "@/types";
import { AUDIT_ACTIONS, recordOrderEvent, writeAuditLog } from "./audit.service";
import { readSettings } from "./settings.service";

// ---------------------------------------------------------------------------
// Order creation
// ---------------------------------------------------------------------------

export interface CreateOrderInput {
  buyerNote?: string;
  buyerPhone?: string;
}

export interface CreatedOrder {
  id: string;
  orderNumber: string;
  total: string;
  status: OrderStatus;
}

/** Human-friendly, collision-resistant order number: EM-20260105-7F3A9C1B. */
export function generateOrderNumber(now: Date = new Date()): string {
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, "");
  const randomPart = randomBytes(4).toString("hex").toUpperCase();
  return `EM-${datePart}-${randomPart}`;
}

/**
 * Convert the buyer's cart into an order at database prices.
 * MUST be called with an interactive transaction client so the caller can attach
 * the first payment proof and clear the cart atomically.
 */
export async function createOrderFromCart(
  buyerId: string,
  input: CreateOrderInput,
  tx: Prisma.TransactionClient,
): Promise<CreatedOrder> {
  const cartItems = await tx.cartItem.findMany({
    where: { userId: buyerId },
    orderBy: { createdAt: "asc" },
    include: {
      product: {
        include: {
          seller: { select: { id: true, userId: true, status: true, approvedAt: true } },
        },
      },
    },
  });

  if (cartItems.length === 0) {
    throw new DomainError("VALIDATION", "Your cart is empty.");
  }

  const now = new Date();
  const pricingLines: { unitPrice: string; quantity: number; sellerApprovedAt: Date | null }[] = [];
  const orderLines: { productId: string; sellerId: string; title: string; type: string; quantity: number }[] = [];

  for (const cartItem of cartItems) {
    const { product } = cartItem;

    if (product.status !== "APPROVED" || product.seller.status !== "APPROVED") {
      throw new DomainError(
        "INVALID_STATE",
        `"${product.title}" is no longer available. Remove it from your cart to continue.`,
      );
    }
    if (product.seller.userId === buyerId) {
      throw new DomainError("VALIDATION", "You cannot purchase your own product.");
    }

    // Digital downloads are licensed per buyer — quantity is always 1.
    const maxQuantity =
      product.type === "DIGITAL_DOWNLOAD" ? 1 : MARKETPLACE_RULES.pricing.maxQuantityPerItem;
    const quantity = Math.min(Math.max(MARKETPLACE_RULES.pricing.minQuantityPerItem, cartItem.quantity), maxQuantity);

    pricingLines.push({
      unitPrice: product.price.toString(),
      quantity,
      sellerApprovedAt: product.seller.approvedAt,
    });
    orderLines.push({
      productId: product.id,
      sellerId: product.seller.id,
      title: product.title,
      type: product.type,
      quantity,
    });
  }

  // Prices and commission are fixed now: later changes to the settings never touch this order.
  const totals = calculateOrderTotals(pricingLines, await readSettings(tx), now);
  const orderNumber = generateOrderNumber(now);

  const order = await tx.order.create({
    data: {
      orderNumber,
      buyerId,
      status: "AWAITING_PAYMENT",
      currency: MARKETPLACE_RULES.currency.code,
      subtotal: toMoneyString(totals.subtotal),
      discountTotal: toMoneyString(totals.discountTotal),
      total: toMoneyString(totals.total),
      platformFeeTotal: toMoneyString(totals.platformFeeTotal),
      sellerEarningTotal: toMoneyString(totals.sellerEarningTotal),
      buyerNote: input.buyerNote?.trim() || null,
      buyerPhone: input.buyerPhone?.trim() || null,
      items: {
        create: orderLines.map((line, index) => {
          const priced = totals.lines[index];
          return {
            productId: line.productId,
            sellerId: line.sellerId,
            titleSnapshot: line.title,
            productTypeSnapshot: line.type as Prisma.OrderItemCreateWithoutOrderInput["productTypeSnapshot"],
            unitPrice: toMoneyString(priced.unitPrice),
            quantity: priced.quantity,
            lineTotal: toMoneyString(priced.lineTotal),
            commissionRate: toRateString(priced.rate),
            platformFee: toMoneyString(priced.platformFee),
            sellerEarning: toMoneyString(priced.sellerEarning),
          };
        }),
      },
    },
    select: { id: true, orderNumber: true, total: true, status: true },
  });

  // The cart is consumed by the order.
  await tx.cartItem.deleteMany({ where: { userId: buyerId } });

  await recordOrderEvent(tx, {
    orderId: order.id,
    type: "ORDER_PLACED",
    message: "Order placed. Submit your payment proof so an admin can verify it.",
    actorId: buyerId,
  });

  await writeAuditLog(
    {
      actor: { id: buyerId, role: "BUYER" },
      action: AUDIT_ACTIONS.orderPlaced,
      entityType: "Order",
      entityId: order.id,
      summary: `Order ${order.orderNumber} placed for ETB ${toMoneyString(order.total)}`,
      metadata: {
        orderNumber: order.orderNumber,
        itemCount: orderLines.length,
        subtotal: toMoneyString(totals.subtotal),
        total: toMoneyString(order.total),
        platformFeeTotal: toMoneyString(totals.platformFeeTotal),
        sellerEarningTotal: toMoneyString(totals.sellerEarningTotal),
      },
    },
    tx,
  );

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    total: toMoneyString(order.total),
    status: order.status,
  };
}

// ---------------------------------------------------------------------------
// Cart & wishlist mutations
// ---------------------------------------------------------------------------

/**
 * Add an approved, live product to the buyer's cart (clamped to allowed quantity).
 * With `exact`, the cart ends up with this quantity instead of that many more.
 */
export async function addToCart(
  userId: string,
  input: AddToCartInput,
  { exact = false }: { exact?: boolean } = {},
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({
      where: { id: input.productId },
      include: { seller: { select: { userId: true, status: true } } },
    });

    if (!product || product.status !== "APPROVED" || product.seller.status !== "APPROVED") {
      throw new DomainError("NOT_FOUND", "This product is not available right now.");
    }
    if (product.seller.userId === userId) {
      throw new DomainError("VALIDATION", "You cannot add your own product to the cart.");
    }

    const maxQuantity =
      product.type === "DIGITAL_DOWNLOAD" ? 1 : MARKETPLACE_RULES.pricing.maxQuantityPerItem;
    const existing = await tx.cartItem.findUnique({
      where: { userId_productId: { userId, productId: product.id } },
    });

    if (existing) {
      const nextQuantity = Math.min((exact ? 0 : existing.quantity) + input.quantity, maxQuantity);
      await tx.cartItem.update({ where: { id: existing.id }, data: { quantity: nextQuantity } });
    } else {
      await tx.cartItem.create({
        data: {
          userId,
          productId: product.id,
          quantity: Math.min(Math.max(1, input.quantity), maxQuantity),
        },
      });
    }
  });
}

/** Set the quantity of a cart line (digital downloads are fixed at 1). */
export async function updateCartItemQuantity(
  userId: string,
  input: { cartItemId: string; quantity: number },
): Promise<void> {
  const item = await prisma.cartItem.findUnique({
    where: { id: input.cartItemId },
    include: { product: { select: { type: true } } },
  });

  if (!item || item.userId !== userId) {
    throw new DomainError("NOT_FOUND", "Cart item not found.");
  }

  const quantity =
    item.product.type === "DIGITAL_DOWNLOAD"
      ? 1
      : Math.min(
          Math.max(MARKETPLACE_RULES.pricing.minQuantityPerItem, input.quantity),
          MARKETPLACE_RULES.pricing.maxQuantityPerItem,
        );

  await prisma.cartItem.update({ where: { id: item.id }, data: { quantity } });
}

/** Remove a single line from the buyer's cart. */
export async function removeCartItem(userId: string, cartItemId: string): Promise<void> {
  await prisma.cartItem.deleteMany({ where: { id: cartItemId, userId } });
}

/** Empty the buyer's cart. */
export async function clearCart(userId: string): Promise<void> {
  await prisma.cartItem.deleteMany({ where: { userId } });
}

/** Add or remove a product from the buyer's wishlist. Returns the new state. */
export async function toggleWishlistItem(
  userId: string,
  productId: string,
): Promise<{ added: boolean }> {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, status: true, seller: { select: { status: true } } },
  });
  if (!product || product.status !== "APPROVED" || product.seller.status !== "APPROVED") {
    throw new DomainError("NOT_FOUND", "This product is not available right now.");
  }

  const existing = await prisma.wishlistItem.findUnique({
    where: { userId_productId: { userId, productId } },
  });

  if (existing) {
    await prisma.wishlistItem.delete({ where: { id: existing.id } });
    return { added: false };
  }

  await prisma.wishlistItem.create({ data: { userId, productId } });
  return { added: true };
}
