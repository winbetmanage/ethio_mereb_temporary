/**
 * Buyer dashboard read queries (Server Components only).
 * Every query is scoped to the authenticated buyer id passed in by the page.
 */
import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { MARKETPLACE_RULES } from "@/config/marketplace";
import { prisma } from "@/lib/db/prisma";
import { PAYMENT_METHOD_LABELS } from "@/lib/utils/badges";
import { NEEDS_BUYER_STATUSES } from "@/lib/utils/buyer-orders";
import { addMoney, toDecimal, toMoneyString } from "@/lib/utils/money";
import type {
  BuyerDownloadItem,
  BuyerOrderDetail,
  BuyerOrderSummary,
  BuyerProfileData,
  CartItemData,
  CartView,
  DeliverableView,
  DisputeView,
  EscrowStatus,
  DownloadFileView,
  EscrowView,
  OrderEventView,
  OrderItemView,
  OrderStatus,
  Paginated,
  PaymentView,
  WishlistItemData,
} from "@/types";
import { productCardSelect, toProductCard } from "./catalog.queries";

/**
 * Order statuses in which the buyer's money is held by the platform (or has
 * been released) and digital files / deliverables are accessible.
 * REFUNDED, CANCELLED, PAYMENT_REJECTED and pre-payment states are excluded.
 */
export const FUNDED_ORDER_STATUSES: OrderStatus[] = [
  "PAID_IN_ESCROW",
  "DELIVERED",
  "COMPLETED",
  "DISPUTED",
];

// ---------------------------------------------------------------------------
// Cart
// ---------------------------------------------------------------------------

export async function getCartView(userId: string): Promise<CartView> {
  const rows = await prisma.cartItem.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: {
      product: {
        select: {
          id: true,
          slug: true,
          title: true,
          price: true,
          type: true,
          status: true,
          seller: { select: { id: true, storeName: true, status: true } },
          images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
        },
      },
    },
  });

  const items: CartItemData[] = rows.map((row) => {
    const { product } = row;
    const available = product.status === "APPROVED" && product.seller.status === "APPROVED";
    const maxQuantity =
      product.type === "DIGITAL_DOWNLOAD" ? 1 : MARKETPLACE_RULES.pricing.maxQuantityPerItem;
    const quantity = Math.min(Math.max(1, row.quantity), maxQuantity);
    const lineTotal = toMoneyString(toDecimal(product.price).times(quantity));

    return {
      id: row.id,
      productId: product.id,
      slug: product.slug,
      title: product.title,
      price: toMoneyString(product.price),
      lineTotal,
      quantity,
      type: product.type,
      imageUrl: product.images[0]?.url ?? null,
      sellerId: product.seller.id,
      sellerName: product.seller.storeName,
      maxQuantity,
      available,
    };
  });

  const availableItems = items.filter((item) => item.available);
  const subtotal = addMoney(...availableItems.map((item) => item.lineTotal), 0);

  return {
    items,
    itemCount: availableItems.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: toMoneyString(subtotal),
    total: toMoneyString(subtotal),
    // Commission is deducted from sellers at order time — the buyer pays the listed price.
    platformFeeTotal: "0.00",
    sellerEarningTotal: "0.00",
  };
}

// ---------------------------------------------------------------------------
// Wishlist
// ---------------------------------------------------------------------------

export async function getWishlistItems(userId: string): Promise<WishlistItemData[]> {
  const rows = await prisma.wishlistItem.findMany({
    where: {
      userId,
      product: { status: "APPROVED", seller: { status: "APPROVED" } },
    },
    orderBy: { createdAt: "desc" },
    include: { product: { select: productCardSelect } },
  });

  return rows.map((row) => ({
    id: row.id,
    product: toProductCard(row.product),
  }));
}

// ---------------------------------------------------------------------------
// Orders list
// ---------------------------------------------------------------------------

/** Numbers shown in the customer sidebar and on the home page. Cached per request. */
export const getBuyerNavCounts = cache(async (userId: string) => {
  const live = { status: "APPROVED", seller: { status: "APPROVED" } } as const;
  const [ordersToAct, cart, savedCount] = await Promise.all([
    prisma.order.count({ where: { buyerId: userId, status: { in: NEEDS_BUYER_STATUSES } } }),
    prisma.cartItem.aggregate({ where: { userId, product: live }, _sum: { quantity: true } }),
    prisma.wishlistItem.count({ where: { userId, product: live } }),
  ]);
  return { ordersToAct, cartCount: cart._sum.quantity ?? 0, savedCount };
});

export interface BuyerOrdersQuery {
  statuses?: OrderStatus[];
  excludeStatuses?: OrderStatus[];
  page?: number;
  pageSize?: number;
}

/**
 * A refund can be asked for while the money is held: before delivery, and after
 * it until the escrow time is over. Only once per order.
 */
function canAskRefund(
  status: OrderStatus,
  escrow: { status: EscrowStatus; releaseDueAt: Date | string | null } | null,
  alreadyAsked: boolean,
): boolean {
  if (alreadyAsked || escrow?.status !== "HELD") return false;
  if (status === "PAID_IN_ESCROW") return true;
  return status === "DELIVERED" && escrow.releaseDueAt !== null && Date.now() < new Date(escrow.releaseDueAt).getTime();
}

/** Phone or email we can offer as the contact for a refund request. */
export async function getBuyerContact(userId: string): Promise<string> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { phone: true, email: true } });
  return user.phone ?? user.email;
}

export async function getBuyerOrders(
  buyerId: string,
  query: BuyerOrdersQuery = {},
): Promise<Paginated<BuyerOrderSummary>> {
  const page = Math.max(1, Math.trunc(query.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.trunc(query.pageSize ?? 20)));
  const where: Prisma.OrderWhereInput = {
    buyerId,
    ...(query.statuses || query.excludeStatuses
      ? { status: { in: query.statuses, notIn: query.excludeStatuses } }
      : {}),
  };

  const [rows, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      orderBy: { placedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        _count: { select: { items: true } },
        escrow: { select: { status: true, releaseDueAt: true } },
        dispute: { select: { id: true } },
        items: {
          orderBy: { createdAt: "asc" },
          take: 3,
          select: {
            titleSnapshot: true,
            product: {
              select: {
                images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
              },
            },
          },
        },
      },
    }),
    prisma.order.count({ where }),
  ]);

  const items: BuyerOrderSummary[] = rows.map((order) => {
    const titles = order.items.map((item) => item.titleSnapshot);
    const extra = order._count.items - titles.length;
    const titleSummary =
      titles.length === 0
        ? "Order"
        : `${titles.slice(0, 2).join(", ")}${titles.length > 2 || extra > 0 ? ` +${Math.max(extra, 0) + Math.max(titles.length - 2, 0)} more` : ""}`;

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      total: toMoneyString(order.total),
      itemCount: order._count.items,
      titleSummary,
      previewImageUrl: order.items[0]?.product.images[0]?.url ?? null,
      placedAt: order.placedAt.toISOString(),
      deliveredAt: order.deliveredAt ? order.deliveredAt.toISOString() : null,
      escrowReleaseAt: order.escrowReleaseAt ? order.escrowReleaseAt.toISOString() : null,
      canAskRefund: canAskRefund(order.status, order.escrow, Boolean(order.dispute)),
    };
  });

  return {
    items,
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// ---------------------------------------------------------------------------
// Order detail (shared loader + buyer-scoped wrapper)
// ---------------------------------------------------------------------------

/** Order detail without permission flags — reused by admin.queries. */
export type OrderDetailCore = Omit<BuyerOrderDetail, "permissions">;

/**
 * Load the full order aggregate regardless of owner. Callers MUST enforce
 * authorisation: getBuyerOrderDetail() for buyers, admin pages behind requireRole.
 */
export async function loadOrderDetail(orderId: string): Promise<OrderDetailCore | null> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        orderBy: { createdAt: "asc" },
        include: {
          product: { select: { slug: true } },
          seller: { select: { id: true, storeName: true } },
          deliverables: {
            orderBy: { createdAt: "asc" },
            include: {
              file: { select: { fileName: true, mimeType: true, sizeBytes: true } },
            },
          },
          review: { select: { id: true, rating: true, title: true, comment: true, createdAt: true } },
        },
      },
      payments: {
        orderBy: { attemptNumber: "desc" },
        include: { receiptFile: { select: { fileName: true } } },
      },
      escrow: true,
      dispute: {
        include: {
          raisedBy: { select: { name: true } },
          evidenceFile: { select: { fileName: true } },
        },
      },
      events: {
        orderBy: { createdAt: "desc" },
        include: { actor: { select: { name: true } } },
      },
    },
  });

  if (!order) return null;

  const digitalProductIds = Array.from(
    new Set(
      order.items
        .filter((item) => item.productTypeSnapshot === "DIGITAL_DOWNLOAD")
        .map((item) => item.productId),
    ),
  );

  // Digital downloads are only listed once the order is funded (escrow held or
  // beyond). Files of the product version purchased are the deliverable.
  const filesByProductId = new Map<string, DownloadFileView[]>();
  if (digitalProductIds.length > 0 && FUNDED_ORDER_STATUSES.includes(order.status)) {
    const productFiles = await prisma.productFile.findMany({
      where: { productId: { in: digitalProductIds } },
      orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
      include: { file: { select: { fileName: true, mimeType: true, sizeBytes: true } } },
    });
    for (const productFile of productFiles) {
      const list = filesByProductId.get(productFile.productId) ?? [];
      list.push({
        fileId: productFile.fileId,
        title: productFile.title,
        fileName: productFile.file.fileName,
        mimeType: productFile.file.mimeType,
        sizeBytes: productFile.file.sizeBytes,
        version: productFile.version,
      });
      filesByProductId.set(productFile.productId, list);
    }
  }

  const items: OrderItemView[] = order.items.map((item) => {
    const deliverables: DeliverableView[] = item.deliverables.map((deliverable) => ({
      id: deliverable.id,
      fileId: deliverable.fileId,
      fileName: deliverable.file.fileName,
      mimeType: deliverable.file.mimeType,
      sizeBytes: deliverable.file.sizeBytes,
      note: deliverable.note,
      createdAt: deliverable.createdAt.toISOString(),
    }));

    return {
      id: item.id,
      productId: item.productId,
      productSlug: item.product.slug,
      title: item.titleSnapshot,
      productType: item.productTypeSnapshot,
      unitPrice: toMoneyString(item.unitPrice),
      quantity: item.quantity,
      lineTotal: toMoneyString(item.lineTotal),
      commissionRate: toDecimal(item.commissionRate).toFixed(4),
      platformFee: toMoneyString(item.platformFee),
      sellerEarning: toMoneyString(item.sellerEarning),
      sellerId: item.seller.id,
      sellerName: item.seller.storeName,
      deliveredAt: item.deliveredAt ? item.deliveredAt.toISOString() : null,
      deliveryNote: item.deliveryNote,
      deliverables,
      downloadFiles:
        item.productTypeSnapshot === "DIGITAL_DOWNLOAD"
          ? (filesByProductId.get(item.productId) ?? [])
          : [],
      review: item.review
        ? {
            id: item.review.id,
            rating: item.review.rating,
            title: item.review.title,
            comment: item.review.comment,
            createdAt: item.review.createdAt.toISOString(),
          }
        : null,
    };
  });

  const payments: PaymentView[] = order.payments.map((payment) => ({
    id: payment.id,
    attemptNumber: payment.attemptNumber,
    method: payment.method,
    amount: toMoneyString(payment.amount),
    provider: payment.accountProvider ?? PAYMENT_METHOD_LABELS[payment.method],
    accountNumber: payment.accountNumber,
    accountName: payment.accountName,
    transactionRef: payment.transactionRef,
    payerName: payment.payerName,
    payerPhone: payment.payerPhone,
    paidAt: payment.paidAt ? payment.paidAt.toISOString() : null,
    status: payment.status,
    rejectionReason: payment.rejectionReason,
    reviewedAt: payment.reviewedAt ? payment.reviewedAt.toISOString() : null,
    createdAt: payment.createdAt.toISOString(),
    receiptFileId: payment.receiptFileId,
    receiptFileName: payment.receiptFile?.fileName ?? null,
  }));

  const escrow: EscrowView | null = order.escrow
    ? {
        status: order.escrow.status,
        amount: toMoneyString(order.escrow.amount),
        heldAt: order.escrow.heldAt.toISOString(),
        releaseDueAt: order.escrow.releaseDueAt ? order.escrow.releaseDueAt.toISOString() : null,
        releasedAt: order.escrow.releasedAt ? order.escrow.releasedAt.toISOString() : null,
        refundedAt: order.escrow.refundedAt ? order.escrow.refundedAt.toISOString() : null,
        frozenAt: order.escrow.frozenAt ? order.escrow.frozenAt.toISOString() : null,
        freezeReason: order.escrow.freezeReason,
        releaseMode: order.escrow.releaseMode,
      }
    : null;

  const dispute: DisputeView | null = order.dispute
    ? {
        id: order.dispute.id,
        reason: order.dispute.reason,
        description: order.dispute.description,
        contact: order.dispute.contact,
        status: order.dispute.status,
        resolutionNotes: order.dispute.resolutionNotes,
        resolvedAt: order.dispute.resolvedAt ? order.dispute.resolvedAt.toISOString() : null,
        createdAt: order.dispute.createdAt.toISOString(),
        evidenceFileId: order.dispute.evidenceFileId,
        evidenceFileName: order.dispute.evidenceFile?.fileName ?? null,
        raisedByName: order.dispute.raisedBy.name,
      }
    : null;

  const events: OrderEventView[] = order.events.map((event) => ({
    id: event.id,
    type: event.type,
    message: event.message,
    actorName: event.actor?.name ?? null,
    createdAt: event.createdAt.toISOString(),
  }));

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    currency: order.currency,
    subtotal: toMoneyString(order.subtotal),
    discountTotal: toMoneyString(order.discountTotal),
    total: toMoneyString(order.total),
    paymentMethod: order.paymentMethod,
    buyerNote: order.buyerNote,
    buyerPhone: order.buyerPhone,
    placedAt: order.placedAt.toISOString(),
    paidAt: order.paidAt ? order.paidAt.toISOString() : null,
    deliveredAt: order.deliveredAt ? order.deliveredAt.toISOString() : null,
    confirmedAt: order.confirmedAt ? order.confirmedAt.toISOString() : null,
    cancelledAt: order.cancelledAt ? order.cancelledAt.toISOString() : null,
    refundedAt: order.refundedAt ? order.refundedAt.toISOString() : null,
    escrowReleaseAt: order.escrowReleaseAt ? order.escrowReleaseAt.toISOString() : null,
    items,
    payments,
    escrow,
    dispute,
    events,
  };
}

/**
 * Buyer-scoped order detail with action permissions evaluated against the same
 * rules the services enforce (escrow time, completed-only reviews …).
 */
export async function getBuyerOrderDetail(
  buyerId: string,
  orderId: string,
): Promise<BuyerOrderDetail | null> {
  // Side by side to save a round trip; nothing is returned unless the order is theirs.
  const [owned, core] = await Promise.all([
    prisma.order.findFirst({ where: { id: orderId, buyerId }, select: { id: true } }),
    loadOrderDetail(orderId),
  ]);
  if (!owned || !core) return null;


  const canSubmitPayment = core.status === "AWAITING_PAYMENT" || core.status === "PAYMENT_REJECTED";
  const canConfirmDelivery = core.status === "DELIVERED";
  const canOpenDispute = canAskRefund(core.status, core.escrow, Boolean(core.dispute));
  const canReview = core.status === "COMPLETED" && core.items.some((item) => item.review === null);

  return {
    ...core,
    permissions: { canSubmitPayment, canConfirmDelivery, canOpenDispute, canReview },
  };
}

// ---------------------------------------------------------------------------
// Downloads library
// ---------------------------------------------------------------------------

export async function getBuyerDownloads(buyerId: string): Promise<BuyerDownloadItem[]> {
  const items = await prisma.orderItem.findMany({
    where: {
      productTypeSnapshot: "DIGITAL_DOWNLOAD",
      order: { buyerId, status: { in: FUNDED_ORDER_STATUSES } },
    },
    orderBy: { createdAt: "desc" },
    include: {
      order: { select: { id: true, orderNumber: true } },
      seller: { select: { storeName: true } },
      product: {
        select: {
          title: true,
          slug: true,
          files: {
            orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
            include: { file: { select: { id: true, fileName: true, mimeType: true, sizeBytes: true } } },
          },
        },
      },
    },
  });

  const fileIds = Array.from(
    new Set(items.flatMap((item) => item.product.files.map((file) => file.fileId))),
  );

  const logRows =
    fileIds.length > 0
      ? await prisma.downloadLog.groupBy({
          by: ["fileId"],
          where: { userId: buyerId, fileId: { in: fileIds } },
          _count: { _all: true },
          _max: { createdAt: true },
        })
      : [];
  const logByFileId = new Map(logRows.map((row) => [row.fileId, row]));

  const downloads: BuyerDownloadItem[] = [];
  for (const item of items) {
    for (const productFile of item.product.files) {
      const log = logByFileId.get(productFile.fileId);
      downloads.push({
        fileId: productFile.fileId,
        title: productFile.title,
        fileName: productFile.file.fileName,
        mimeType: productFile.file.mimeType,
        sizeBytes: productFile.file.sizeBytes,
        version: productFile.version,
        productTitle: item.product.title,
        productSlug: item.product.slug,
        sellerName: item.seller.storeName,
        orderId: item.order.id,
        orderNumber: item.order.orderNumber,
        orderItemId: item.id,
        deliveredAt: item.deliveredAt ? item.deliveredAt.toISOString() : null,
        downloadCount: log?._count._all ?? 0,
        lastDownloadedAt: log?._max.createdAt ? log._max.createdAt.toISOString() : null,
      });
    }
  }

  return downloads;
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  "AWAITING_PAYMENT",
  "PAYMENT_UNDER_REVIEW",
  "PAID_IN_ESCROW",
  "DELIVERED",
  "DISPUTED",
];

export async function getBuyerProfile(userId: string): Promise<BuyerProfileData | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      locale: true,
      membershipTier: true,
      createdAt: true,
    },
  });
  if (!user) return null;

  const [totalOrders, activeOrders, completedOrders, spentAgg, wishlistCount] = await prisma.$transaction([
    prisma.order.count({ where: { buyerId: userId, status: { not: "CANCELLED" } } }),
    prisma.order.count({ where: { buyerId: userId, status: { in: ACTIVE_ORDER_STATUSES } } }),
    prisma.order.count({ where: { buyerId: userId, status: "COMPLETED" } }),
    prisma.order.aggregate({
      where: { buyerId: userId, status: { in: FUNDED_ORDER_STATUSES } },
      _sum: { total: true },
    }),
    prisma.wishlistItem.count({ where: { userId } }),
  ]);

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    locale: user.locale,
    membershipTier: user.membershipTier,
    createdAt: user.createdAt.toISOString(),
    stats: {
      totalOrders,
      activeOrders,
      completedOrders,
      totalSpent: toMoneyString(spentAgg._sum.total ?? 0),
      wishlistCount,
    },
  };
}
