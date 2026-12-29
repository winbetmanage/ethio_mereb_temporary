/**
 * Admin dashboard read queries (Server Components only).
 * Pages calling these functions must sit behind requireRole("ADMIN").
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { PAYMENT_METHOD_LABELS } from "@/lib/utils/badges";
import { addMoney, formatETB, toDecimal, toMoneyString } from "@/lib/utils/money";
import type {
  AdminDisputeItem,
  AdminOrderDetailData,
  AdminOrderRow,
  AdminOverviewData,
  AdminQueueCounts,
  AdminPayoutItem,
  AdminReportItem,
  AdminUserRow,
  AnalyticsData,
  AuditLogRow,
  DisputeStatus,
  KycQueueItem,
  KycStatus,
  NotificationFeed,
  OrderStatus,
  PaymentQueueItem,
  PaymentStatus,
  PayoutStatus,
  ProductQueueItem,
  ProductStatus,
  ReportStatus,
  SellerApplicationItem,
  SellerStatus,
  UserRole,
} from "@/types";
import { jsonToStringArray } from "./catalog.queries";
import { loadOrderDetail } from "./buyer.queries";

// ---------------------------------------------------------------------------
// Audit logs
// ---------------------------------------------------------------------------

export async function listAuditLogs(
  options: { action?: string; limit?: number } = {},
): Promise<AuditLogRow[]> {
  const limit = Math.min(200, Math.max(1, Math.trunc(options.limit ?? 100)));
  const rows = await prisma.auditLog.findMany({
    where: options.action ? { action: options.action } : undefined,
    orderBy: { createdAt: "desc" },
    take: limit,
    include: { actor: { select: { name: true, email: true } } },
  });

  return rows.map((row) => ({
    id: row.id,
    actorName: row.actor?.name ?? null,
    actorEmail: row.actor?.email ?? null,
    actorRole: row.actorRole,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    summary: row.summary,
    metadata: row.metadata === null ? null : JSON.stringify(row.metadata),
    ipAddress: row.ipAddress,
    createdAt: row.createdAt.toISOString(),
  }));
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

/** Payments waiting for a check, newest first, for the bell in the top bar. */
const OPEN_DISPUTE: Prisma.DisputeWhereInput = { status: { in: ["OPEN", "UNDER_REVIEW"] } };

/** Payments and refund requests that wait for an admin. */
export async function getAdminNotifications(): Promise<NotificationFeed> {
  const [unreadPayments, unreadRefunds, payments, refunds] = await Promise.all([
    prisma.payment.count({ where: { status: "PENDING", seenAt: null } }),
    prisma.dispute.count({ where: { ...OPEN_DISPUTE, seenAt: null } }),
    prisma.payment.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        amount: true,
        method: true,
        accountProvider: true,
        createdAt: true,
        seenAt: true,
        order: { select: { buyer: { select: { name: true } } } },
      },
    }),
    prisma.dispute.findMany({
      where: OPEN_DISPUTE,
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        createdAt: true,
        seenAt: true,
        raisedBy: { select: { name: true } },
        order: { select: { orderNumber: true, total: true } },
      },
    }),
  ]);
  const items = [
    ...payments.map((row) => ({
      id: row.id,
      title: `${row.order.buyer.name} paid ${formatETB(row.amount)}`,
      body: `Check the payment to ${row.accountProvider ?? PAYMENT_METHOD_LABELS[row.method]}`,
      href: `/admin/payments#payment-${row.id}`,
      createdAt: row.createdAt.toISOString(),
      unread: row.seenAt === null,
    })),
    ...refunds.map((row) => ({
      id: row.id,
      title: `${row.raisedBy.name} asks for ${formatETB(row.order.total)} back`,
      body: `Refund request, order ${row.order.orderNumber}`,
      href: `/admin/disputes#refund-${row.id}`,
      createdAt: row.createdAt.toISOString(),
      unread: row.seenAt === null,
    })),
  ];
  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { unread: unreadPayments + unreadRefunds, items: items.slice(0, 10) };
}

export async function getAdminQueueCounts(): Promise<AdminQueueCounts> {
  const [payments, products, applications, kyc, disputes, reports, payouts] = await Promise.all([
    prisma.payment.count({ where: { status: "PENDING" } }),
    prisma.product.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.sellerProfile.count({ where: { status: "PENDING" } }),
    prisma.kycSubmission.count({ where: { status: "PENDING" } }),
    prisma.dispute.count({ where: { status: { in: ["OPEN", "UNDER_REVIEW"] } } }),
    prisma.report.count({ where: { status: "OPEN" } }),
    prisma.payout.count({ where: { status: { in: ["REQUESTED", "APPROVED"] } } }),
  ]);
  return { payments, products, sellers: applications + kyc, disputes, reports, payouts };
}

export async function getAdminOverview(): Promise<AdminOverviewData> {
  const now = new Date();

  const [
    releasedEscrowAgg,
    releasedOrdersAgg,
    heldEscrowAgg,
    heldEscrowCount,
    frozenEscrowAgg,
    pendingPayments,
    pendingProducts,
    pendingSellerApplications,
    pendingKyc,
    openDisputes,
    openReports,
    pendingPayoutsAgg,
    eligibleReleases,
    totalUsers,
    totalOrders,
    recentAuditLogs,
  ] = await Promise.all([
    prisma.escrow.aggregate({ where: { status: "RELEASED" }, _sum: { amount: true } }),
    prisma.order.aggregate({
      where: { status: "COMPLETED" },
      _sum: { platformFeeTotal: true },
    }),
    prisma.escrow.aggregate({ where: { status: "HELD" }, _sum: { amount: true } }),
    prisma.escrow.count({ where: { status: "HELD" } }),
    prisma.escrow.aggregate({ where: { status: "FROZEN" }, _sum: { amount: true } }),
    prisma.payment.count({ where: { status: "PENDING" } }),
    prisma.product.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.sellerProfile.count({ where: { status: "PENDING" } }),
    prisma.kycSubmission.count({ where: { status: "PENDING" } }),
    prisma.dispute.count({ where: { status: { in: ["OPEN", "UNDER_REVIEW"] } } }),
    prisma.report.count({ where: { status: "OPEN" } }),
    prisma.payout.aggregate({
      where: { status: { in: ["REQUESTED", "APPROVED"] } },
      _count: { _all: true },
      _sum: { amount: true },
    }),
    prisma.escrow.count({
      where: {
        status: "HELD",
        releaseDueAt: { lte: now },
        order: { status: "DELIVERED", dispute: { is: null } },
      },
    }),
    prisma.user.count(),
    prisma.order.count(),
    listAuditLogs({ limit: 8 }),
  ]);

  return {
    metrics: {
      gmvReleased: toMoneyString(releasedEscrowAgg._sum.amount ?? 0),
      commissionEarned: toMoneyString(releasedOrdersAgg._sum.platformFeeTotal ?? 0),
      escrowHeld: toMoneyString(heldEscrowAgg._sum.amount ?? 0),
      escrowHeldCount: heldEscrowCount,
      escrowFrozen: toMoneyString(frozenEscrowAgg._sum.amount ?? 0),
      pendingPayments,
      pendingProducts,
      pendingSellerApplications,
      pendingKyc,
      openDisputes,
      openReports,
      pendingPayouts: pendingPayoutsAgg._count._all,
      pendingPayoutTotal: toMoneyString(pendingPayoutsAgg._sum.amount ?? 0),
      eligibleReleases,
      totalUsers,
      totalOrders,
    },
    recentAuditLogs,
  };
}

// ---------------------------------------------------------------------------
// Manual payment confirmation queue
// ---------------------------------------------------------------------------

export async function listPaymentQueue(
  status: PaymentStatus = "PENDING",
  limit = 50,
): Promise<PaymentQueueItem[]> {
  const rows = await prisma.payment.findMany({
    where: { status },
    orderBy: { createdAt: "asc" },
    take: limit,
    include: {
      receiptFile: { select: { fileName: true, mimeType: true } },
      order: {
        select: {
          id: true,
          orderNumber: true,
          status: true,
          total: true,
          buyer: { select: { name: true, email: true } },
          items: {
            orderBy: { createdAt: "asc" },
            select: { titleSnapshot: true, seller: { select: { storeName: true } } },
          },
        },
      },
    },
  });

  return rows.map((payment) => {
    const titles = payment.order.items.map((item) => item.titleSnapshot);
    const sellerNames = Array.from(new Set(payment.order.items.map((item) => item.seller.storeName)));
    const itemsSummary =
      titles.length === 0
        ? "Order"
        : `${titles.slice(0, 2).join(", ")}${titles.length > 2 ? ` +${titles.length - 2} more` : ""}`;

    return {
      id: payment.id,
      orderId: payment.order.id,
      orderNumber: payment.order.orderNumber,
      orderStatus: payment.order.status,
      amount: toMoneyString(payment.amount),
      orderTotal: toMoneyString(payment.order.total),
      method: payment.method,
      provider: payment.accountProvider ?? PAYMENT_METHOD_LABELS[payment.method],
      accountNumber: payment.accountNumber,
      accountName: payment.accountName,
      transactionRef: payment.transactionRef,
      payerName: payment.payerName,
      payerPhone: payment.payerPhone,
      paidAt: payment.paidAt ? payment.paidAt.toISOString() : null,
      attemptNumber: payment.attemptNumber,
      status: payment.status,
      rejectionReason: payment.rejectionReason,
      reviewedAt: payment.reviewedAt ? payment.reviewedAt.toISOString() : null,
      createdAt: payment.createdAt.toISOString(),
      receiptFileId: payment.receiptFileId,
      receiptFileName: payment.receiptFile?.fileName ?? null,
      receiptMimeType: payment.receiptFile?.mimeType ?? null,
      unread: payment.status === "PENDING" && payment.seenAt === null,
      buyerName: payment.order.buyer.name,
      buyerEmail: payment.order.buyer.email,
      itemsSummary,
      sellerNames,
    };
  });
}

// ---------------------------------------------------------------------------
// Product moderation queue
// ---------------------------------------------------------------------------

export async function listProductQueue(
  status?: ProductStatus,
  limit = 60,
): Promise<ProductQueueItem[]> {
  const rows = await prisma.product.findMany({
    where: status ? { status } : undefined,
    orderBy: [{ submittedAt: "asc" }, { createdAt: "asc" }],
    take: limit,
    include: {
      category: { select: { name: true } },
      seller: { select: { id: true, storeName: true, ratingAvg: true } },
      images: { orderBy: { sortOrder: "asc" }, select: { url: true } },
      files: {
        orderBy: { createdAt: "asc" },
        include: { file: { select: { fileName: true, sizeBytes: true } } },
      },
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
    sellerId: product.seller.id,
    sellerName: product.seller.storeName,
    sellerRatingAvg: Number(product.seller.ratingAvg),
    shortDescription: product.shortDescription,
    description: product.description,
    images: product.images.map((image) => image.url),
    deliveryDays: product.deliveryDays,
    revisionsIncluded: product.revisionsIncluded,
    scopeSummary: product.scopeSummary,
    deliverables: jsonToStringArray(product.deliverables),
    buyerRequirements: product.buyerRequirements,
    supportPeriodDays: product.supportPeriodDays,
    websitePages: product.websitePages,
    websiteFeatures: jsonToStringArray(product.websiteFeatures),
    preorderReleaseDate: product.preorderReleaseDate
      ? product.preorderReleaseDate.toISOString()
      : null,
    files: product.files.map((file) => ({
      fileId: file.fileId,
      fileName: file.file.fileName,
      sizeBytes: file.file.sizeBytes,
      title: file.title,
    })),
    submittedAt: product.submittedAt ? product.submittedAt.toISOString() : null,
    reviewedAt: product.reviewedAt ? product.reviewedAt.toISOString() : null,
    reviewNotes: product.reviewNotes,
    isResubmission: Boolean(
      product.submittedAt &&
        product.reviewedAt &&
        product.submittedAt.getTime() > product.reviewedAt.getTime(),
    ),
  }));
}

// ---------------------------------------------------------------------------
// Seller applications & KYC queue
// ---------------------------------------------------------------------------

export async function listSellerApplications(status?: SellerStatus): Promise<SellerApplicationItem[]> {
  const rows = await prisma.sellerProfile.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
    },
  });

  return rows.map((seller) => ({
    id: seller.id,
    userId: seller.userId,
    storeName: seller.storeName,
    slug: seller.slug,
    tagline: seller.tagline,
    bio: seller.bio,
    region: seller.region,
    city: seller.city,
    phone: seller.phone,
    status: seller.status,
    createdAt: seller.createdAt.toISOString(),
    approvedAt: seller.approvedAt ? seller.approvedAt.toISOString() : null,
    rejectionReason: seller.rejectionReason,
    userName: seller.user.name,
    userEmail: seller.user.email,
    userPhone: seller.user.phone,
  }));
}

export async function listKycQueue(status?: KycStatus): Promise<KycQueueItem[]> {
  const rows = await prisma.kycSubmission.findMany({
    where: status ? { status } : undefined,
    orderBy: { submittedAt: status === "PENDING" ? "asc" : "desc" },
    take: 100,
    include: {
      documentFile: { select: { fileName: true } },
      businessLicenseFile: { select: { fileName: true } },
      seller: {
        select: {
          id: true,
          storeName: true,
          lifetimeSalesEtb: true,
          user: { select: { email: true } },
        },
      },
    },
  });

  return rows.map((submission) => ({
    id: submission.id,
    sellerId: submission.sellerId,
    storeName: submission.seller.storeName,
    legalName: submission.legalName,
    idType: submission.idType,
    idNumber: submission.idNumber,
    status: submission.status,
    submittedAt: submission.submittedAt.toISOString(),
    reviewedAt: submission.reviewedAt ? submission.reviewedAt.toISOString() : null,
    reviewNotes: submission.reviewNotes,
    documentFileId: submission.documentFileId,
    documentFileName: submission.documentFile.fileName,
    businessLicenseFileId: submission.businessLicenseFileId,
    businessLicenseFileName: submission.businessLicenseFile?.fileName ?? null,
    sellerEmail: submission.seller.user.email,
    lifetimeSales: toMoneyString(submission.seller.lifetimeSalesEtb),
  }));
}

// ---------------------------------------------------------------------------
// Orders & escrow inspection
// ---------------------------------------------------------------------------

function isReleaseEligible(input: {
  orderStatus: OrderStatus;
  escrowStatus: string | null | undefined;
  releaseDueAt: Date | null | undefined;
  hasDispute: boolean;
  now: Date;
}): boolean {
  return (
    input.orderStatus === "DELIVERED" &&
    input.escrowStatus === "HELD" &&
    !input.hasDispute &&
    !!input.releaseDueAt &&
    input.releaseDueAt.getTime() <= input.now.getTime()
  );
}

export async function listAdminOrders(
  options: { status?: OrderStatus; limit?: number } = {},
): Promise<AdminOrderRow[]> {
  const limit = Math.min(200, Math.max(1, Math.trunc(options.limit ?? 100)));
  const now = new Date();

  const rows = await prisma.order.findMany({
    where: options.status ? { status: options.status } : undefined,
    orderBy: { placedAt: "desc" },
    take: limit,
    include: {
      buyer: { select: { name: true, email: true } },
      items: {
        select: { seller: { select: { storeName: true } } },
      },
      escrow: { select: { status: true, amount: true, releaseDueAt: true } },
      dispute: { select: { status: true } },
    },
  });

  return rows.map((order) => ({
    id: order.id,
    orderNumber: order.orderNumber,
    buyerName: order.buyer.name,
    buyerEmail: order.buyer.email,
    status: order.status,
    total: toMoneyString(order.total),
    platformFeeTotal: toMoneyString(order.platformFeeTotal),
    sellerEarningTotal: toMoneyString(order.sellerEarningTotal),
    paymentMethod: order.paymentMethod,
    placedAt: order.placedAt.toISOString(),
    paidAt: order.paidAt ? order.paidAt.toISOString() : null,
    deliveredAt: order.deliveredAt ? order.deliveredAt.toISOString() : null,
    escrowReleaseAt: order.escrowReleaseAt ? order.escrowReleaseAt.toISOString() : null,
    itemCount: order.items.length,
    sellers: Array.from(new Set(order.items.map((item) => item.seller.storeName))),
    escrowStatus: order.escrow?.status ?? null,
    escrowAmount: order.escrow ? toMoneyString(order.escrow.amount) : null,
    escrowReleaseDueAt:
      order.escrow?.releaseDueAt ? order.escrow.releaseDueAt.toISOString() : null,
    disputeStatus: order.dispute?.status ?? null,
    releaseEligible: isReleaseEligible({
      orderStatus: order.status,
      escrowStatus: order.escrow?.status,
      releaseDueAt: order.escrow?.releaseDueAt,
      hasDispute: Boolean(order.dispute),
      now,
    }),
  }));
}

export async function getAdminOrderDetail(orderId: string): Promise<AdminOrderDetailData | null> {
  const core = await loadOrderDetail(orderId);
  if (!core) return null;

  const sellerIds = Array.from(new Set(core.items.map((item) => item.sellerId)));
  const [buyerRow, sellers] = await Promise.all([
    prisma.order.findUnique({
      where: { id: orderId },
      select: { buyer: { select: { id: true, name: true, email: true, phone: true } } },
    }),
    prisma.sellerProfile.findMany({
      where: { id: { in: sellerIds } },
      select: {
        id: true,
        storeName: true,
        escrowPendingBalance: true,
        availableBalance: true,
      },
    }),
  ]);
  if (!buyerRow) return null;

  const releaseDueMs = core.escrow?.releaseDueAt ? new Date(core.escrow.releaseDueAt).getTime() : null;
  const releaseEligible =
    core.status === "DELIVERED" &&
    core.escrow?.status === "HELD" &&
    !core.dispute &&
    releaseDueMs !== null &&
    releaseDueMs <= Date.now();

  return {
    ...core,
    // Admin actions are governed by admin.actions.ts, not buyer permissions.
    permissions: {
      canSubmitPayment: false,
      canConfirmDelivery: false,
      canOpenDispute: false,
      canReview: false,
    },
    buyer: buyerRow.buyer,
    releaseEligible,
    sellers: sellers.map((seller) => ({
      id: seller.id,
      storeName: seller.storeName,
      escrowPending: toMoneyString(seller.escrowPendingBalance),
      available: toMoneyString(seller.availableBalance),
    })),
  };
}

// ---------------------------------------------------------------------------
// Disputes
// ---------------------------------------------------------------------------

export async function listDisputes(status?: DisputeStatus): Promise<AdminDisputeItem[]> {
  const rows = await prisma.dispute.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      raisedBy: { select: { name: true, email: true } },
      evidenceFile: { select: { fileName: true } },
      order: {
        select: {
          id: true,
          orderNumber: true,
          status: true,
          total: true,
          buyer: { select: { name: true } },
          items: {
            orderBy: { createdAt: "asc" },
            select: {
              titleSnapshot: true,
              productTypeSnapshot: true,
              lineTotal: true,
              deliveredAt: true,
              seller: { select: { storeName: true } },
            },
          },
          escrow: { select: { status: true, amount: true, frozenAt: true } },
        },
      },
    },
  });

  return rows.map((dispute) => ({
    id: dispute.id,
    orderId: dispute.order.id,
    orderNumber: dispute.order.orderNumber,
    orderStatus: dispute.order.status,
    orderTotal: toMoneyString(dispute.order.total),
    reason: dispute.reason,
    description: dispute.description,
    contact: dispute.contact,
    unread: dispute.seenAt === null,
    status: dispute.status,
    createdAt: dispute.createdAt.toISOString(),
    resolvedAt: dispute.resolvedAt ? dispute.resolvedAt.toISOString() : null,
    resolutionNotes: dispute.resolutionNotes,
    evidenceFileId: dispute.evidenceFileId,
    evidenceFileName: dispute.evidenceFile?.fileName ?? null,
    raisedByName: dispute.raisedBy.name,
    raisedByEmail: dispute.raisedBy.email,
    buyerName: dispute.order.buyer.name,
    sellerNames: Array.from(new Set(dispute.order.items.map((item) => item.seller.storeName))),
    escrowStatus: dispute.order.escrow?.status ?? null,
    escrowAmount: dispute.order.escrow ? toMoneyString(dispute.order.escrow.amount) : null,
    escrowFrozenAt: dispute.order.escrow?.frozenAt
      ? dispute.order.escrow.frozenAt.toISOString()
      : null,
    items: dispute.order.items.map((item) => ({
      title: item.titleSnapshot,
      type: item.productTypeSnapshot,
      lineTotal: toMoneyString(item.lineTotal),
      deliveredAt: item.deliveredAt ? item.deliveredAt.toISOString() : null,
    })),
  }));
}

// ---------------------------------------------------------------------------
// Payouts
// ---------------------------------------------------------------------------

export async function listAdminPayouts(
  options: { status?: PayoutStatus } = {},
): Promise<AdminPayoutItem[]> {
  const rows = await prisma.payout.findMany({
    where: options.status ? { status: options.status } : undefined,
    orderBy: { requestedAt: "desc" },
    take: 150,
    include: {
      seller: {
        select: {
          id: true,
          storeName: true,
          kycStatus: true,
          lifetimeSalesEtb: true,
          user: { select: { name: true, email: true } },
        },
      },
    },
  });

  const sellerIds = Array.from(new Set(rows.map((payout) => payout.sellerId)));
  const sequenceByPayoutId = new Map<string, number>();

  if (sellerIds.length > 0) {
    // Sequence = position among the seller's non-rejected payouts (1st, 2nd, 3rd …).
    const nonRejected = await prisma.payout.findMany({
      where: { sellerId: { in: sellerIds }, status: { not: "REJECTED" } },
      orderBy: [{ requestedAt: "asc" }, { id: "asc" }],
      select: { id: true, sellerId: true },
    });
    const counters = new Map<string, number>();
    for (const payout of nonRejected) {
      const next = (counters.get(payout.sellerId) ?? 0) + 1;
      counters.set(payout.sellerId, next);
      sequenceByPayoutId.set(payout.id, next);
    }
  }

  return rows.map((payout) => ({
    id: payout.id,
    payoutNumber: payout.payoutNumber,
    sellerId: payout.sellerId,
    storeName: payout.seller.storeName,
    sellerName: payout.seller.user.name,
    sellerEmail: payout.seller.user.email,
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
    kycStatus: payout.seller.kycStatus,
    lifetimeSales: toMoneyString(payout.seller.lifetimeSalesEtb),
    payoutSequence: sequenceByPayoutId.get(payout.id) ?? 1,
  }));
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export async function listAdminUsers(
  options: { q?: string; role?: UserRole; limit?: number } = {},
): Promise<AdminUserRow[]> {
  const q = options.q?.trim();
  const limit = Math.min(200, Math.max(1, Math.trunc(options.limit ?? 100)));

  const where: Prisma.UserWhereInput = {
    ...(options.role ? { role: options.role } : {}),
    ...(q ? { OR: [{ name: { contains: q } }, { email: { contains: q } }] } : {}),
  };

  const rows = await prisma.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      status: true,
      locale: true,
      createdAt: true,
      lastLoginAt: true,
      _count: { select: { orders: true } },
      sellerProfile: { select: { id: true, storeName: true, status: true } },
    },
  });

  return rows.map((user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    locale: user.locale,
    createdAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    sellerId: user.sellerProfile?.id ?? null,
    sellerStoreName: user.sellerProfile?.storeName ?? null,
    sellerStatus: user.sellerProfile?.status ?? null,
    ordersCount: user._count.orders,
  }));
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

export async function listAdminReports(status?: ReportStatus): Promise<AdminReportItem[]> {
  const rows = await prisma.report.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      reporter: { select: { name: true, email: true } },
      product: { select: { id: true, title: true, slug: true } },
      reportedUser: { select: { id: true, name: true } },
    },
  });

  return rows.map((report) => ({
    id: report.id,
    reason: report.reason,
    details: report.details,
    status: report.status,
    createdAt: report.createdAt.toISOString(),
    resolvedAt: report.reviewedAt ? report.reviewedAt.toISOString() : null,
    resolutionNotes: report.resolutionNotes,
    reporterName: report.reporter.name,
    reporterEmail: report.reporter.email,
    productId: report.product?.id ?? null,
    productTitle: report.product?.title ?? null,
    productSlug: report.product?.slug ?? null,
    reportedUserId: report.reportedUser?.id ?? null,
    reportedUserName: report.reportedUser?.name ?? null,
  }));
}

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------

export async function getAnalytics(): Promise<AnalyticsData> {
  const [releasedAgg, heldAgg, refundedAgg, paidOutAgg, statusRows, completedItems] =
    await Promise.all([
      prisma.order.aggregate({
        where: { status: "COMPLETED" },
        _sum: { total: true, platformFeeTotal: true, sellerEarningTotal: true },
        _count: { _all: true },
      }),
      prisma.escrow.aggregate({ where: { status: "HELD" }, _sum: { amount: true } }),
      prisma.escrow.aggregate({ where: { status: "REFUNDED" }, _sum: { amount: true } }),
      prisma.payout.aggregate({ where: { status: "PAID" }, _sum: { amount: true } }),
      prisma.order.groupBy({
        by: ["status"],
        orderBy: { status: "asc" },
        _count: { _all: true },
        _sum: { total: true },
      }),
      prisma.orderItem.findMany({
        where: { order: { status: "COMPLETED" } },
        select: {
          orderId: true,
          quantity: true,
          lineTotal: true,
          platformFee: true,
          product: { select: { category: { select: { slug: true, name: true } } } },
          seller: { select: { id: true, storeName: true } },
          order: {
            select: { confirmedAt: true, deliveredAt: true, paidAt: true, placedAt: true },
          },
        },
      }),
    ]);

  const completedCount = releasedAgg._count._all;
  const gmvReleased = toDecimal(releasedAgg._sum.total ?? 0);

  // ---- Category & seller breakdown (released sales only) ----
  interface CategoryBucket {
    categorySlug: string;
    categoryName: string;
    units: number;
    gmv: ReturnType<typeof toDecimal>;
    commission: ReturnType<typeof toDecimal>;
  }
  interface SellerBucket {
    sellerId: string;
    storeName: string;
    gmv: ReturnType<typeof toDecimal>;
    commission: ReturnType<typeof toDecimal>;
    orderIds: Set<string>;
  }

  const categoryMap = new Map<string, CategoryBucket>();
  const sellerMap = new Map<string, SellerBucket>();

  for (const item of completedItems) {
    const lineTotal = toDecimal(item.lineTotal);
    const commission = toDecimal(item.platformFee);

    const category = categoryMap.get(item.product.category.slug) ?? {
      categorySlug: item.product.category.slug,
      categoryName: item.product.category.name,
      units: 0,
      gmv: toDecimal(0),
      commission: toDecimal(0),
    };
    category.units += item.quantity;
    category.gmv = category.gmv.plus(lineTotal);
    category.commission = category.commission.plus(commission);
    categoryMap.set(item.product.category.slug, category);

    const seller = sellerMap.get(item.seller.id) ?? {
      sellerId: item.seller.id,
      storeName: item.seller.storeName,
      gmv: toDecimal(0),
      commission: toDecimal(0),
      orderIds: new Set<string>(),
    };
    seller.gmv = seller.gmv.plus(lineTotal);
    seller.commission = seller.commission.plus(commission);
    seller.orderIds.add(item.orderId);
    sellerMap.set(item.seller.id, seller);
  }

  const categoryBreakdown = Array.from(categoryMap.values())
    .sort((a, b) => b.gmv.comparedTo(a.gmv))
    .map((bucket) => ({
      categorySlug: bucket.categorySlug,
      categoryName: bucket.categoryName,
      units: bucket.units,
      gmv: toMoneyString(bucket.gmv),
      commission: toMoneyString(bucket.commission),
    }));

  const topSellers = Array.from(sellerMap.values())
    .sort((a, b) => b.gmv.comparedTo(a.gmv))
    .slice(0, 8)
    .map((bucket) => ({
      sellerId: bucket.sellerId,
      storeName: bucket.storeName,
      gmv: toMoneyString(bucket.gmv),
      commission: toMoneyString(bucket.commission),
      orders: bucket.orderIds.size,
    }));

  // ---- Last 6 months of released sales ----
  const now = new Date();
  const monthKeys: { key: string; label: string }[] = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    monthKeys.push({
      key: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`,
      label: date.toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }),
    });
  }
  const monthBuckets = new Map<
    string,
    { gmv: ReturnType<typeof toDecimal>; commission: ReturnType<typeof toDecimal>; orderIds: Set<string> }
  >();
  for (const month of monthKeys) {
    monthBuckets.set(month.key, { gmv: toDecimal(0), commission: toDecimal(0), orderIds: new Set() });
  }

  for (const item of completedItems) {
    const when = item.order.confirmedAt ?? item.order.deliveredAt ?? item.order.paidAt ?? item.order.placedAt;
    const key = `${when.getUTCFullYear()}-${String(when.getUTCMonth() + 1).padStart(2, "0")}`;
    const bucket = monthBuckets.get(key);
    if (!bucket) continue;
    bucket.gmv = bucket.gmv.plus(toDecimal(item.lineTotal));
    bucket.commission = bucket.commission.plus(toDecimal(item.platformFee));
    bucket.orderIds.add(item.orderId);
  }

  const monthly = monthKeys.map((month) => {
    const bucket = monthBuckets.get(month.key)!;
    return {
      month: month.label,
      gmv: toMoneyString(bucket.gmv),
      commission: toMoneyString(bucket.commission),
      orders: bucket.orderIds.size,
    };
  });

  return {
    totals: {
      gmvReleased: toMoneyString(gmvReleased),
      commission: toMoneyString(releasedAgg._sum.platformFeeTotal ?? 0),
      sellerNet: toMoneyString(releasedAgg._sum.sellerEarningTotal ?? 0),
      releasedOrders: completedCount,
      escrowHeld: toMoneyString(heldAgg._sum.amount ?? 0),
      refundedTotal: toMoneyString(refundedAgg._sum.amount ?? 0),
      paidOut: toMoneyString(paidOutAgg._sum.amount ?? 0),
      averageOrderValue:
        completedCount > 0 ? toMoneyString(gmvReleased.dividedBy(completedCount)) : "0.00",
    },
    statusBreakdown: statusRows.map((row) => ({
      status: row.status,
      count: row._count._all,
      total: toMoneyString(row._sum.total ?? 0),
    })),
    categoryBreakdown,
    topSellers,
    monthly,
  };
}

/** Aggregate helper re-exported for convenience in admin pages. */
export function sumMoneyStrings(values: string[]): string {
  return toMoneyString(addMoney(...values, 0));
}
