/**
 * Seller dashboard read queries (Server Components only).
 * All queries are scoped to the seller profile id resolved from the session.
 */
import type { Prisma, ProductStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCommissionRate, getNewSellerWindowEndsAt, isWithinNewSellerWindow } from "@/lib/utils/pricing";
import { toDecimal, toMoneyString, toRateString } from "@/lib/utils/money";
import type {
  DeliverableView,
  EscrowStatus,
  KycSubmissionView,
  LedgerEntryView,
  NotificationFeed,
  PayoutView,
  SellerAnalyticsData,
  SellerBalanceView,
  SellerDashboardStats,
  SellerEscrowGroup,
  SellerEscrowView,
  SellerKycState,
  SellerOrderItemView,
  SellerProductForEdit,
  SellerProductListItem,
  SellerProfileSummary,
} from "@/types";
import { FUNDED_ORDER_STATUSES } from "./buyer.queries";
import { jsonToStringArray } from "./catalog.queries";
import { getSellerBalanceView } from "../services/payout.service";
import { readSettings } from "../services/settings.service";

// ---------------------------------------------------------------------------
// Profile summary
// ---------------------------------------------------------------------------

export async function getSellerProfileSummary(sellerId: string): Promise<SellerProfileSummary | null> {
  const [rates, seller] = await Promise.all([readSettings(), prisma.sellerProfile.findUnique({
    where: { id: sellerId },
    select: {
      id: true,
      storeName: true,
      slug: true,
      tagline: true,
      bio: true,
      region: true,
      city: true,
      phone: true,
      status: true,
      rejectionReason: true,
      approvedAt: true,
      ratingAvg: true,
      ratingCount: true,
      completedSalesCount: true,
      kycStatus: true,
      payoutMethod: true,
      payoutAccountName: true,
      payoutAccountNumber: true,
    },
  })]);
  if (!seller) return null;

  const now = new Date();
  const windowEndsAt = getNewSellerWindowEndsAt(seller.approvedAt);

  return {
    id: seller.id,
    storeName: seller.storeName,
    slug: seller.slug,
    tagline: seller.tagline,
    bio: seller.bio,
    region: seller.region,
    city: seller.city,
    phone: seller.phone,
    status: seller.status,
    rejectionReason: seller.rejectionReason,
    approvedAt: seller.approvedAt ? seller.approvedAt.toISOString() : null,
    ratingAvg: Number(seller.ratingAvg),
    ratingCount: seller.ratingCount,
    completedSalesCount: seller.completedSalesCount,
    kycStatus: seller.kycStatus,
    payoutMethod: seller.payoutMethod,
    payoutAccountName: seller.payoutAccountName,
    payoutAccountNumber: seller.payoutAccountNumber,
    isNewSeller: rates.newSellerRate < rates.standardRate && isWithinNewSellerWindow(seller.approvedAt, now),
    commissionRate: toRateString(getCommissionRate(seller.approvedAt, rates, now)),
    newSellerWindowEndsAt: windowEndsAt ? windowEndsAt.toISOString() : null,
  };
}

// ---------------------------------------------------------------------------
// Dashboard stats
// ---------------------------------------------------------------------------

export async function getSellerDashboardStats(sellerId: string): Promise<SellerDashboardStats> {
  const [statusRows, seller, toFulfillCount, deliveredCount, recentSales] = await Promise.all([
    prisma.product.groupBy({
      by: ["status"],
      where: { sellerId },
      _count: { _all: true },
    }),
    prisma.sellerProfile.findUnique({
      where: { id: sellerId },
      select: { completedSalesCount: true, ratingAvg: true, ratingCount: true },
    }),
    prisma.orderItem.count({
      where: {
        sellerId,
        deliveredAt: null,
        productTypeSnapshot: { not: "DIGITAL_DOWNLOAD" },
        order: { status: "PAID_IN_ESCROW" },
      },
    }),
    prisma.orderItem.count({
      where: {
        sellerId,
        deliveredAt: { not: null },
        productTypeSnapshot: { not: "DIGITAL_DOWNLOAD" },
        order: { status: { in: FUNDED_ORDER_STATUSES } },
      },
    }),
    listSellerOrderItems(sellerId, { limit: 5 }),
  ]);

  const countByStatus = new Map<ProductStatus, number>(
    statusRows.map((row) => [row.status, row._count._all]),
  );

  return {
    activeProducts: countByStatus.get("APPROVED") ?? 0,
    pendingProducts: countByStatus.get("PENDING_REVIEW") ?? 0,
    needsChangesProducts:
      (countByStatus.get("CHANGES_REQUESTED") ?? 0) + (countByStatus.get("REJECTED") ?? 0),
    draftProducts: countByStatus.get("DRAFT") ?? 0,
    totalSalesCount: seller?.completedSalesCount ?? 0,
    toFulfillCount,
    deliveredCount,
    recentSales,
    ratingAvg: Number(seller?.ratingAvg ?? 0),
    ratingCount: seller?.ratingCount ?? 0,
  };
}

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------

/** Items the seller still has to deliver (sidebar badge). */
export function countItemsToDeliver(sellerId: string): Promise<number> {
  return prisma.orderItem.count({
    where: {
      sellerId,
      deliveredAt: null,
      productTypeSnapshot: { not: "DIGITAL_DOWNLOAD" },
      order: { status: "PAID_IN_ESCROW" },
    },
  });
}

function newBucket() {
  return { units: 0, orderIds: new Set<string>(), sales: toDecimal(0), fees: toDecimal(0), earnings: toDecimal(0) };
}

const monthKey = (date: Date) => `${date.getUTCFullYear()}-${date.getUTCMonth()}`;

export async function getSellerAnalytics(sellerId: string): Promise<SellerAnalyticsData> {
  const [items, products] = await Promise.all([
    prisma.orderItem.findMany({
      where: { sellerId, order: { status: { in: FUNDED_ORDER_STATUSES } } },
      select: {
        orderId: true,
        productId: true,
        quantity: true,
        lineTotal: true,
        platformFee: true,
        sellerEarning: true,
        order: { select: { paidAt: true, placedAt: true } },
      },
    }),
    prisma.product.findMany({
      where: { sellerId },
      select: { id: true, title: true, status: true, ratingAvg: true, ratingCount: true },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const now = new Date();
  const months = [5, 4, 3, 2, 1, 0].map((offset) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    return {
      key: monthKey(date),
      label: date.toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }),
      bucket: newBucket(),
    };
  });
  const byMonth = new Map(months.map((month) => [month.key, month.bucket]));
  const byProduct = new Map(products.map((product) => [product.id, newBucket()]));
  const total = newBucket();

  for (const item of items) {
    const targets = [
      total,
      byMonth.get(monthKey(item.order.paidAt ?? item.order.placedAt)),
      byProduct.get(item.productId),
    ];
    for (const bucket of targets) {
      if (!bucket) continue;
      bucket.units += item.quantity;
      bucket.orderIds.add(item.orderId);
      bucket.sales = bucket.sales.plus(toDecimal(item.lineTotal));
      bucket.fees = bucket.fees.plus(toDecimal(item.platformFee));
      bucket.earnings = bucket.earnings.plus(toDecimal(item.sellerEarning));
    }
  }

  const period = (bucket: ReturnType<typeof newBucket>) => ({
    units: bucket.units,
    orders: bucket.orderIds.size,
    sales: toMoneyString(bucket.sales),
  });

  return {
    totals: {
      ...period(total),
      fees: toMoneyString(total.fees),
      earnings: toMoneyString(total.earnings),
      averageOrder: total.orderIds.size > 0 ? toMoneyString(total.sales.dividedBy(total.orderIds.size)) : "0.00",
    },
    thisMonth: period(months[5]!.bucket),
    lastMonth: period(months[4]!.bucket),
    monthly: months.map(({ label, bucket }) => ({
      month: label,
      gmv: toMoneyString(bucket.sales),
      commission: toMoneyString(bucket.fees),
      orders: bucket.orderIds.size,
    })),
    products: products
      .map((product) => ({ product, bucket: byProduct.get(product.id)! }))
      .sort((a, b) => b.bucket.sales.comparedTo(a.bucket.sales))
      .map(({ product, bucket }) => ({
        id: product.id,
        title: product.title,
        status: product.status,
        units: bucket.units,
        sales: toMoneyString(bucket.sales),
        earnings: toMoneyString(bucket.earnings),
        ratingAvg: Number(product.ratingAvg),
        ratingCount: product.ratingCount,
      })),
  };
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

export async function listSellerProducts(sellerId: string): Promise<SellerProductListItem[]> {
  const rows = await prisma.product.findMany({
    where: { sellerId },
    orderBy: [{ updatedAt: "desc" }],
    include: {
      category: { select: { name: true, slug: true } },
      images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
    },
  });

  return rows.map((product) => ({
    id: product.id,
    title: product.title,
    slug: product.slug,
    type: product.type,
    status: product.status,
    price: toMoneyString(product.price),
    categoryName: product.category.name,
    categorySlug: product.category.slug,
    imageUrl: product.images[0]?.url ?? null,
    updatedAt: product.updatedAt.toISOString(),
    submittedAt: product.submittedAt ? product.submittedAt.toISOString() : null,
    reviewNotes: product.reviewNotes,
    salesCount: product.salesCount,
    ratingAvg: Number(product.ratingAvg),
    ratingCount: product.ratingCount,
  }));
}

export async function getSellerProductForEdit(
  sellerId: string,
  productId: string,
): Promise<SellerProductForEdit | null> {
  const product = await prisma.product.findFirst({
    where: { id: productId, sellerId },
    include: {
      category: { select: { slug: true } },
      images: { orderBy: { sortOrder: "asc" }, select: { url: true } },
      files: {
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
        include: { file: { select: { id: true, fileName: true, sizeBytes: true } } },
      },
    },
  });
  if (!product) return null;

  return {
    id: product.id,
    title: product.title,
    shortDescription: product.shortDescription ?? "",
    description: product.description,
    categorySlug: product.category.slug,
    type: product.type,
    price: toMoneyString(product.price),
    compareAtPrice: product.compareAtPrice ? toMoneyString(product.compareAtPrice) : null,
    imageUrls: product.images.map((image) => image.url),
    deliveryDays: product.deliveryDays,
    revisionsIncluded: product.revisionsIncluded,
    scopeSummary: product.scopeSummary,
    deliverables: jsonToStringArray(product.deliverables),
    buyerRequirements: product.buyerRequirements,
    supportPeriodDays: product.supportPeriodDays,
    websitePages: product.websitePages,
    websiteFeatures: jsonToStringArray(product.websiteFeatures),
    preorderReleaseDate: product.preorderReleaseDate
      ? product.preorderReleaseDate.toISOString().slice(0, 10)
      : null,
    status: product.status,
    reviewNotes: product.reviewNotes,
    files: product.files.map((file) => ({
      fileId: file.fileId,
      title: file.title,
      fileName: file.file.fileName,
      sizeBytes: file.file.sizeBytes,
    })),
  };
}

// ---------------------------------------------------------------------------
// Sales & fulfillment
// ---------------------------------------------------------------------------

export async function listSellerOrderItems(
  sellerId: string,
  options: { limit?: number } = {},
): Promise<SellerOrderItemView[]> {
  const rows = await prisma.orderItem.findMany({
    where: {
      sellerId,
      order: { status: { in: FUNDED_ORDER_STATUSES } },
    },
    orderBy: [{ order: { paidAt: "desc" } }, { createdAt: "desc" }],
    ...(options.limit ? { take: options.limit } : {}),
    include: {
      product: { select: { slug: true } },
      order: {
        select: {
          id: true,
          orderNumber: true,
          status: true,
          paidAt: true,
          buyer: { select: { name: true } },
        },
      },
      deliverables: {
        orderBy: { createdAt: "asc" },
        include: { file: { select: { fileName: true, mimeType: true, sizeBytes: true } } },
      },
    },
  });

  return rows.map((item) => {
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
      orderId: item.order.id,
      orderNumber: item.order.orderNumber,
      buyerName: item.order.buyer.name,
      productTitle: item.titleSnapshot,
      productType: item.productTypeSnapshot,
      productSlug: item.product.slug,
      quantity: item.quantity,
      lineTotal: toMoneyString(item.lineTotal),
      platformFee: toMoneyString(item.platformFee),
      sellerEarning: toMoneyString(item.sellerEarning),
      commissionRate: toRateString(item.commissionRate),
      orderStatus: item.order.status,
      paidAt: item.order.paidAt ? item.order.paidAt.toISOString() : null,
      deliveredAt: item.deliveredAt ? item.deliveredAt.toISOString() : null,
      deliveryNote: item.deliveryNote,
      deliverables,
      canDeliver:
        !item.deliveredAt &&
        item.productTypeSnapshot !== "DIGITAL_DOWNLOAD" &&
        item.order.status === "PAID_IN_ESCROW",
      createdAt: item.createdAt.toISOString(),
    };
  });
}

// ---------------------------------------------------------------------------
// Escrow & notifications
// ---------------------------------------------------------------------------

const ESCROW_STATUSES: Record<SellerEscrowGroup, EscrowStatus[]> = {
  pending: ["HELD", "FROZEN"],
  freed: ["RELEASED"],
  refunded: ["REFUNDED"],
};

/** The seller's money that is waiting in escrow, freed to them, or returned to buyers. */
export async function getSellerEscrow(sellerId: string, group: SellerEscrowGroup): Promise<SellerEscrowView> {
  const inGroup = (key: SellerEscrowGroup): Prisma.OrderItemWhereInput => ({
    sellerId,
    order: { escrow: { is: { status: { in: ESCROW_STATUSES[key] } } } },
  });
  const total = (key: SellerEscrowGroup) =>
    prisma.orderItem.aggregate({ where: inGroup(key), _sum: { sellerEarning: true }, _count: { _all: true } });

  const [pending, freed, refunded, rows] = await Promise.all([
    total("pending"),
    total("freed"),
    total("refunded"),
    prisma.orderItem.findMany({
      where: inGroup(group),
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        titleSnapshot: true,
        sellerEarning: true,
        order: {
          select: {
            orderNumber: true,
            paidAt: true,
            buyer: { select: { name: true } },
            escrow: {
              select: { status: true, releaseDueAt: true, releasedAt: true, refundedAt: true, releaseMode: true },
            },
          },
        },
      },
    }),
  ]);
  const summary = (value: typeof pending) => ({
    amount: toMoneyString(value._sum.sellerEarning ?? 0),
    count: value._count._all,
  });

  return {
    totals: { pending: summary(pending), freed: summary(freed), refunded: summary(refunded) },
    items: rows.map((row) => {
      const escrow = row.order.escrow!;
      return {
        id: row.id,
        title: row.titleSnapshot,
        orderNumber: row.order.orderNumber,
        buyerName: row.order.buyer.name,
        earning: toMoneyString(row.sellerEarning),
        paidAt: row.order.paidAt?.toISOString() ?? null,
        status: escrow.status,
        releaseDueAt: escrow.releaseDueAt?.toISOString() ?? null,
        settledAt: (escrow.releasedAt ?? escrow.refundedAt)?.toISOString() ?? null,
        releaseMode: escrow.releaseMode,
      };
    }),
  };
}

/** Latest messages for the bell. */
export async function getUserNotifications(userId: string): Promise<NotificationFeed> {
  const [unread, rows] = await Promise.all([
    prisma.notification.count({ where: { userId, readAt: null } }),
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  return {
    unread,
    items: rows.map((row) => ({
      id: row.id,
      title: row.title,
      body: row.body,
      href: row.href,
      createdAt: row.createdAt.toISOString(),
      unread: row.readAt === null,
    })),
  };
}

// ---------------------------------------------------------------------------
// Payouts, ledger & KYC
// ---------------------------------------------------------------------------

export async function listSellerPayouts(sellerId: string): Promise<PayoutView[]> {
  const rows = await prisma.payout.findMany({
    where: { sellerId },
    orderBy: { requestedAt: "desc" },
  });

  return rows.map((payout) => ({
    id: payout.id,
    payoutNumber: payout.payoutNumber,
    amount: toMoneyString(payout.amount),
    status: payout.status,
    method: payout.method,
    accountName: payout.accountName,
    accountNumber: payout.accountNumber,
    sellerNote: payout.sellerNote,
    adminNote: payout.adminNote,
    rejectionReason: payout.rejectionReason,
    payoutReference: payout.payoutReference,
    requestedAt: payout.requestedAt.toISOString(),
    reviewedAt: payout.reviewedAt ? payout.reviewedAt.toISOString() : null,
    paidAt: payout.paidAt ? payout.paidAt.toISOString() : null,
  }));
}

export async function listSellerLedger(sellerId: string, limit = 50): Promise<LedgerEntryView[]> {
  const rows = await prisma.sellerLedgerEntry.findMany({
    where: { sellerId },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      order: { select: { orderNumber: true } },
      payout: { select: { payoutNumber: true } },
    },
  });

  return rows.map((entry) => ({
    id: entry.id,
    type: entry.type,
    amount: toMoneyString(entry.amount),
    pendingAfter: toMoneyString(entry.pendingAfter),
    availableAfter: toMoneyString(entry.availableAfter),
    note: entry.note,
    createdAt: entry.createdAt.toISOString(),
    orderNumber: entry.order?.orderNumber ?? null,
    payoutNumber: entry.payout?.payoutNumber ?? null,
  }));
}

export async function getSellerKycState(sellerId: string): Promise<SellerKycState> {
  const [seller, balance, submissions] = await Promise.all([
    prisma.sellerProfile.findUnique({
      where: { id: sellerId },
      select: { kycStatus: true },
    }),
    getSellerBalanceView(sellerId),
    prisma.kycSubmission.findMany({
      where: { sellerId },
      orderBy: { submittedAt: "desc" },
      include: {
        documentFile: { select: { fileName: true } },
        businessLicenseFile: { select: { fileName: true } },
      },
    }),
  ]);

  const views: KycSubmissionView[] = submissions.map((submission) => ({
    id: submission.id,
    legalName: submission.legalName,
    idType: submission.idType,
    idNumber: submission.idNumber,
    status: submission.status,
    reviewNotes: submission.reviewNotes,
    submittedAt: submission.submittedAt.toISOString(),
    reviewedAt: submission.reviewedAt ? submission.reviewedAt.toISOString() : null,
    documentFileId: submission.documentFileId,
    documentFileName: submission.documentFile.fileName,
    businessLicenseFileId: submission.businessLicenseFileId,
    businessLicenseFileName: submission.businessLicenseFile?.fileName ?? null,
  }));

  return {
    kycStatus: seller?.kycStatus ?? "NOT_REQUIRED",
    balance,
    submissions: views,
  };
}

export type { SellerBalanceView };
