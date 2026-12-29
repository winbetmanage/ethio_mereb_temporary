/**
 * Shared contracts between the server layer (services/queries), Server Actions
 * and UI components. All DTO fields are JSON-serialisable: money is a fixed
 * decimal string (e.g. "1250.00"), dates are ISO-8601 strings.
 */
import type {
  DisputeReason,
  DisputeStatus,
  EscrowReleaseMode,
  EscrowStatus,
  FilePurpose,
  KycStatus,
  MembershipTier,
  OrderEventType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PayoutStatus,
  PrintOnDemandStatus,
  ProductStatus,
  ProductType,
  ReportStatus,
  SellerLedgerEntryType,
  SellerStatus,
  UserRole,
  UserStatus,
} from "@prisma/client";

export type {
  DisputeReason,
  DisputeStatus,
  EscrowReleaseMode,
  EscrowStatus,
  FilePurpose,
  KycStatus,
  MembershipTier,
  OrderEventType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PayoutStatus,
  PrintOnDemandStatus,
  ProductStatus,
  ProductType,
  ReportStatus,
  SellerLedgerEntryType,
  SellerStatus,
  UserRole,
  UserStatus,
};

// ---------------------------------------------------------------------------
// Actions / domain errors
// ---------------------------------------------------------------------------

/** Return shape of every form-bound Server Action (used with useActionState). */
export type ActionState = {
  ok: boolean;
  message?: string;
  /** Field name → list of messages (from Zod). */
  fieldErrors?: Record<string, string[]>;
} | null;

export type DomainErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION"
  | "CONFLICT"
  | "INVALID_STATE"
  | "KYC_REQUIRED"
  | "INSUFFICIENT_BALANCE"
  | "PAYOUT_LIMIT"
  | "RATE_LIMITED"
  | "INTERNAL";

/**
 * Expected, user-facing failure raised by domain services. Server Actions turn
 * it into a friendly ActionState; anything else is logged and shown generically.
 */
export class DomainError extends Error {
  readonly code: DomainErrorCode;
  readonly fieldErrors?: Record<string, string[]>;

  constructor(code: DomainErrorCode, message: string, fieldErrors?: Record<string, string[]>) {
    super(message);
    this.name = "DomainError";
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

// ---------------------------------------------------------------------------
// Auth / session
// ---------------------------------------------------------------------------

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  locale: string;
  membershipTier: MembershipTier;
  sellerId: string | null;
  sellerStatus: SellerStatus | null;
  storeName: string | null;
  kycStatus: KycStatus | null;
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export interface ProductCardData {
  id: string;
  slug: string;
  title: string;
  shortDescription: string | null;
  price: string;
  compareAtPrice: string | null;
  type: ProductType;
  categoryName: string;
  categorySlug: string;
  sellerId: string;
  sellerName: string;
  sellerVerified: boolean;
  imageUrl: string | null;
  ratingAvg: number;
  ratingCount: number;
  salesCount: number;
  isFeatured: boolean;
  deliveryDays: number | null;
  preorderReleaseDate: string | null;
  createdAt: string;
}

export interface ProductCommentItem {
  id: string;
  body: string;
  authorName: string;
  authorBadge: "Admin" | "Seller" | null;
  isMine: boolean;
  canDelete: boolean;
  createdAt: string;
}

export interface ProductReviewItem {
  id: string;
  rating: number;
  title: string | null;
  comment: string | null;
  buyerName: string;
  createdAt: string;
  sellerReply: string | null;
}

export interface ProductDetailData extends ProductCardData {
  description: string;
  revisionsIncluded: number | null;
  scopeSummary: string | null;
  deliverables: string[];
  buyerRequirements: string | null;
  supportPeriodDays: number | null;
  websitePages: number | null;
  websiteFeatures: string[];
  images: { id: string; url: string; alt: string | null }[];
  files: { id: string; title: string; fileName: string; sizeBytes: number; version: number; isPrimary: boolean }[];
  seller: {
    id: string;
    storeName: string;
    slug: string;
    tagline: string | null;
    bio: string | null;
    logoUrl: string | null;
    region: string | null;
    city: string | null;
    ratingAvg: number;
    ratingCount: number;
    completedSalesCount: number;
    approvedAt: string | null;
    kycVerified: boolean;
  };
  reviews: ProductReviewItem[];
}

export interface SellerPublicProfileData {
  id: string;
  storeName: string;
  slug: string;
  tagline: string | null;
  bio: string | null;
  logoUrl: string | null;
  region: string | null;
  city: string | null;
  approvedAt: string | null;
  ratingAvg: number;
  ratingCount: number;
  completedSalesCount: number;
  kycVerified: boolean;
  products: ProductCardData[];
}

export interface CategorySummary {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  productCount: number;
}

export interface CatalogFilters {
  q?: string;
  category?: string;
  type?: ProductType;
  minPrice?: string;
  maxPrice?: string;
  sort?: "newest" | "popular" | "price_asc" | "price_desc" | "rating";
  page?: number;
  pageSize?: number;
  diasporaOnly?: boolean;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

// ---------------------------------------------------------------------------
// Cart & wishlist
// ---------------------------------------------------------------------------

export interface CartItemData {
  id: string;
  productId: string;
  slug: string;
  title: string;
  price: string;
  lineTotal: string;
  quantity: number;
  type: ProductType;
  imageUrl: string | null;
  sellerId: string;
  sellerName: string;
  maxQuantity: number;
  /** False when the product was unpublished or the seller was suspended after it was added. */
  available: boolean;
}

export interface CartView {
  items: CartItemData[];
  itemCount: number;
  subtotal: string;
  total: string;
  platformFeeTotal: string;
  sellerEarningTotal: string;
}

export interface WishlistItemData {
  id: string;
  product: ProductCardData;
}

// ---------------------------------------------------------------------------
// Orders / escrow / payments
// ---------------------------------------------------------------------------

export interface DeliverableView {
  id: string;
  fileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  note: string | null;
  createdAt: string;
}

export interface DownloadFileView {
  fileId: string;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  version: number;
}

export interface OrderItemView {
  id: string;
  productId: string;
  productSlug: string;
  title: string;
  productType: ProductType;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
  commissionRate: string;
  platformFee: string;
  sellerEarning: string;
  sellerId: string;
  sellerName: string;
  deliveredAt: string | null;
  deliveryNote: string | null;
  deliverables: DeliverableView[];
  downloadFiles: DownloadFileView[];
  review: { id: string; rating: number; title: string | null; comment: string | null; createdAt: string } | null;
}

export interface OrderEventView {
  id: string;
  type: OrderEventType;
  message: string;
  actorName: string | null;
  createdAt: string;
}

export interface PaymentView {
  id: string;
  attemptNumber: number;
  method: PaymentMethod;
  /** Account type the buyer paid to, e.g. "Telebirr" or "Awash Bank". */
  provider: string;
  accountNumber: string | null;
  accountName: string | null;
  amount: string;
  transactionRef: string | null;
  payerName: string | null;
  payerPhone: string | null;
  paidAt: string | null;
  status: PaymentStatus;
  rejectionReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
  receiptFileId: string | null;
  receiptFileName: string | null;
}

export interface DisputeView {
  id: string;
  reason: DisputeReason;
  description: string;
  contact: string;
  status: DisputeStatus;
  resolutionNotes: string | null;
  resolvedAt: string | null;
  createdAt: string;
  evidenceFileId: string | null;
  evidenceFileName: string | null;
  raisedByName: string;
}

export interface EscrowView {
  status: EscrowStatus;
  amount: string;
  heldAt: string;
  releaseDueAt: string | null;
  releasedAt: string | null;
  refundedAt: string | null;
  frozenAt: string | null;
  freezeReason: string | null;
  releaseMode: EscrowReleaseMode | null;
}

export interface BuyerOrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  total: string;
  itemCount: number;
  titleSummary: string;
  previewImageUrl: string | null;
  placedAt: string;
  deliveredAt: string | null;
  escrowReleaseAt: string | null;
  canAskRefund: boolean;
}

export interface BuyerOrderDetail {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  currency: string;
  subtotal: string;
  discountTotal: string;
  total: string;
  paymentMethod: PaymentMethod | null;
  buyerNote: string | null;
  buyerPhone: string | null;
  placedAt: string;
  paidAt: string | null;
  deliveredAt: string | null;
  confirmedAt: string | null;
  cancelledAt: string | null;
  refundedAt: string | null;
  escrowReleaseAt: string | null;
  items: OrderItemView[];
  payments: PaymentView[];
  escrow: EscrowView | null;
  dispute: DisputeView | null;
  events: OrderEventView[];
  permissions: {
    canSubmitPayment: boolean;
    canConfirmDelivery: boolean;
    canOpenDispute: boolean;
    canReview: boolean;
  };
}

export interface BuyerProfileData {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  locale: string;
  membershipTier: MembershipTier;
  createdAt: string;
  stats: {
    totalOrders: number;
    activeOrders: number;
    completedOrders: number;
    totalSpent: string;
    wishlistCount: number;
  };
}

export interface BuyerDownloadItem {
  fileId: string;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  version: number;
  productTitle: string;
  productSlug: string;
  sellerName: string;
  orderId: string;
  orderNumber: string;
  orderItemId: string;
  deliveredAt: string | null;
  downloadCount: number;
  lastDownloadedAt: string | null;
}

// ---------------------------------------------------------------------------
// Seller
// ---------------------------------------------------------------------------

export interface SellerProductListItem {
  id: string;
  title: string;
  slug: string;
  type: ProductType;
  status: ProductStatus;
  price: string;
  categoryName: string;
  categorySlug: string;
  imageUrl: string | null;
  updatedAt: string;
  submittedAt: string | null;
  reviewNotes: string | null;
  salesCount: number;
  ratingAvg: number;
  ratingCount: number;
}

export interface SellerProductFileInput {
  fileId: string;
  title: string;
  fileName: string;
  sizeBytes: number;
}

export interface SellerProductForEdit {
  id: string;
  title: string;
  shortDescription: string;
  description: string;
  categorySlug: string;
  type: ProductType;
  price: string;
  compareAtPrice: string | null;
  imageUrls: string[];
  deliveryDays: number | null;
  revisionsIncluded: number | null;
  scopeSummary: string | null;
  deliverables: string[];
  buyerRequirements: string | null;
  supportPeriodDays: number | null;
  websitePages: number | null;
  websiteFeatures: string[];
  preorderReleaseDate: string | null;
  status: ProductStatus;
  reviewNotes: string | null;
  files: SellerProductFileInput[];
}

export interface SellerOrderItemView {
  id: string;
  orderId: string;
  orderNumber: string;
  buyerName: string;
  productTitle: string;
  productType: ProductType;
  productSlug: string;
  quantity: number;
  lineTotal: string;
  platformFee: string;
  sellerEarning: string;
  commissionRate: string;
  orderStatus: OrderStatus;
  paidAt: string | null;
  deliveredAt: string | null;
  deliveryNote: string | null;
  deliverables: DeliverableView[];
  canDeliver: boolean;
  createdAt: string;
}

export interface PayoutView {
  id: string;
  payoutNumber: string;
  amount: string;
  status: PayoutStatus;
  /** Account type, e.g. "Telebirr". */
  method: string;
  accountName: string;
  accountNumber: string;
  sellerNote: string | null;
  adminNote: string | null;
  rejectionReason: string | null;
  payoutReference: string | null;
  requestedAt: string;
  reviewedAt: string | null;
  paidAt: string | null;
}

export interface LedgerEntryView {
  id: string;
  type: SellerLedgerEntryType;
  amount: string;
  pendingAfter: string;
  availableAfter: string;
  note: string | null;
  createdAt: string;
  orderNumber: string | null;
  payoutNumber: string | null;
}

export interface SellerBalanceView {
  escrowPending: string;
  available: string;
  lifetimeSales: string;
  completedSalesCount: number;
  totalPaidOut: string;
  pendingPayoutTotal: string;
  minPayout: string;
  maxRequestable: string;
  payoutCount: number;
  nonRejectedPayoutCount: number;
  kycStatus: KycStatus;
  kycRequired: boolean;
  kycReason: string | null;
  canRequestPayout: boolean;
  blockReason: string | null;
}

export interface SellerProfileSummary {
  id: string;
  storeName: string;
  slug: string;
  tagline: string | null;
  bio: string | null;
  region: string | null;
  city: string | null;
  phone: string | null;
  status: SellerStatus;
  rejectionReason: string | null;
  approvedAt: string | null;
  ratingAvg: number;
  ratingCount: number;
  completedSalesCount: number;
  kycStatus: KycStatus;
  payoutMethod: string | null;
  payoutAccountName: string | null;
  payoutAccountNumber: string | null;
  isNewSeller: boolean;
  commissionRate: string;
  newSellerWindowEndsAt: string | null;
}

export interface SellerPeriodSales {
  units: number;
  orders: number;
  sales: string;
}

/** Paid sales only: unpaid and refunded orders are left out. */
export interface SellerAnalyticsData {
  totals: SellerPeriodSales & { fees: string; earnings: string; averageOrder: string };
  thisMonth: SellerPeriodSales;
  lastMonth: SellerPeriodSales;
  monthly: { month: string; gmv: string; commission: string; orders: number }[];
  products: {
    id: string;
    title: string;
    status: ProductStatus;
    units: number;
    sales: string;
    earnings: string;
    ratingAvg: number;
    ratingCount: number;
  }[];
}

export interface SellerDashboardStats {
  activeProducts: number;
  pendingProducts: number;
  needsChangesProducts: number;
  draftProducts: number;
  totalSalesCount: number;
  toFulfillCount: number;
  deliveredCount: number;
  recentSales: SellerOrderItemView[];
  ratingAvg: number;
  ratingCount: number;
}

export interface KycSubmissionView {
  id: string;
  legalName: string;
  idType: string;
  idNumber: string;
  status: KycStatus;
  reviewNotes: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  documentFileId: string;
  documentFileName: string;
  businessLicenseFileId: string | null;
  businessLicenseFileName: string | null;
}

export interface SellerKycState {
  kycStatus: KycStatus;
  balance: SellerBalanceView;
  submissions: KycSubmissionView[];
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export interface PaymentQueueItem {
  id: string;
  orderId: string;
  orderNumber: string;
  orderStatus: OrderStatus;
  amount: string;
  orderTotal: string;
  method: PaymentMethod;
  /** Account type the buyer paid to, e.g. "Telebirr" or "Awash Bank". */
  provider: string;
  accountNumber: string | null;
  accountName: string | null;
  transactionRef: string | null;
  payerName: string | null;
  payerPhone: string | null;
  paidAt: string | null;
  attemptNumber: number;
  status: PaymentStatus;
  rejectionReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
  receiptFileId: string | null;
  receiptFileName: string | null;
  receiptMimeType: string | null;
  /** Not looked at by an admin yet. */
  unread: boolean;
  buyerName: string;
  buyerEmail: string;
  itemsSummary: string;
  sellerNames: string[];
}

export interface ProductQueueItem {
  id: string;
  title: string;
  slug: string;
  type: ProductType;
  status: ProductStatus;
  price: string;
  categoryName: string;
  sellerId: string;
  sellerName: string;
  sellerRatingAvg: number;
  shortDescription: string | null;
  description: string;
  images: string[];
  deliveryDays: number | null;
  revisionsIncluded: number | null;
  scopeSummary: string | null;
  deliverables: string[];
  buyerRequirements: string | null;
  supportPeriodDays: number | null;
  websitePages: number | null;
  websiteFeatures: string[];
  preorderReleaseDate: string | null;
  files: { fileId: string; fileName: string; sizeBytes: number; title: string }[];
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewNotes: string | null;
  isResubmission: boolean;
}

export interface SellerApplicationItem {
  id: string;
  userId: string;
  storeName: string;
  slug: string;
  tagline: string | null;
  bio: string | null;
  region: string | null;
  city: string | null;
  phone: string | null;
  status: SellerStatus;
  createdAt: string;
  approvedAt: string | null;
  rejectionReason: string | null;
  userName: string;
  userEmail: string;
  userPhone: string | null;
}

export interface KycQueueItem {
  id: string;
  sellerId: string;
  storeName: string;
  legalName: string;
  idType: string;
  idNumber: string;
  status: KycStatus;
  submittedAt: string;
  reviewedAt: string | null;
  reviewNotes: string | null;
  documentFileId: string;
  documentFileName: string;
  businessLicenseFileId: string | null;
  businessLicenseFileName: string | null;
  sellerEmail: string;
  lifetimeSales: string;
}

export interface AdminOrderRow {
  id: string;
  orderNumber: string;
  buyerName: string;
  buyerEmail: string;
  status: OrderStatus;
  total: string;
  platformFeeTotal: string;
  sellerEarningTotal: string;
  paymentMethod: PaymentMethod | null;
  placedAt: string;
  paidAt: string | null;
  deliveredAt: string | null;
  escrowReleaseAt: string | null;
  itemCount: number;
  sellers: string[];
  escrowStatus: EscrowStatus | null;
  escrowAmount: string | null;
  escrowReleaseDueAt: string | null;
  disputeStatus: DisputeStatus | null;
  releaseEligible: boolean;
}

export interface AdminDisputeItem {
  id: string;
  orderId: string;
  orderNumber: string;
  orderStatus: OrderStatus;
  orderTotal: string;
  reason: DisputeReason;
  description: string;
  /** Phone or email the buyer left for the admin. */
  contact: string;
  unread: boolean;
  status: DisputeStatus;
  createdAt: string;
  resolvedAt: string | null;
  resolutionNotes: string | null;
  evidenceFileId: string | null;
  evidenceFileName: string | null;
  raisedByName: string;
  raisedByEmail: string;
  buyerName: string;
  sellerNames: string[];
  escrowStatus: EscrowStatus | null;
  escrowAmount: string | null;
  escrowFrozenAt: string | null;
  items: { title: string; type: ProductType; lineTotal: string; deliveredAt: string | null }[];
}

export interface AdminPayoutItem {
  id: string;
  payoutNumber: string;
  sellerId: string;
  storeName: string;
  sellerName: string;
  sellerEmail: string;
  amount: string;
  status: PayoutStatus;
  /** Account type, e.g. "Telebirr". */
  method: string;
  accountName: string;
  accountNumber: string;
  sellerNote: string | null;
  adminNote: string | null;
  rejectionReason: string | null;
  payoutReference: string | null;
  requestedAt: string;
  reviewedAt: string | null;
  paidAt: string | null;
  kycStatus: KycStatus;
  lifetimeSales: string;
  payoutSequence: number;
}

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  locale: string;
  createdAt: string;
  lastLoginAt: string | null;
  sellerId: string | null;
  sellerStoreName: string | null;
  sellerStatus: SellerStatus | null;
  ordersCount: number;
}

export interface AdminReportItem {
  id: string;
  reason: string;
  details: string;
  status: ReportStatus;
  createdAt: string;
  resolvedAt: string | null;
  resolutionNotes: string | null;
  reporterName: string;
  reporterEmail: string;
  productId: string | null;
  productTitle: string | null;
  productSlug: string | null;
  reportedUserId: string | null;
  reportedUserName: string | null;
}

/** Work waiting in each admin queue, shown as sidebar badges. */
export interface AdminQueueCounts {
  payments: number;
  products: number;
  /** Seller applications plus identity checks. */
  sellers: number;
  disputes: number;
  reports: number;
  payouts: number;
}

export interface AdminOverviewData {
  metrics: {
    gmvReleased: string;
    commissionEarned: string;
    escrowHeld: string;
    escrowHeldCount: number;
    escrowFrozen: string;
    pendingPayments: number;
    pendingProducts: number;
    pendingSellerApplications: number;
    pendingKyc: number;
    openDisputes: number;
    openReports: number;
    pendingPayouts: number;
    pendingPayoutTotal: string;
    eligibleReleases: number;
    totalUsers: number;
    totalOrders: number;
  };
  recentAuditLogs: AuditLogRow[];
}

export interface AdminOrderDetailData extends BuyerOrderDetail {
  buyer: { id: string; name: string; email: string; phone: string | null };
  releaseEligible: boolean;
  sellers: { id: string; storeName: string; escrowPending: string; available: string }[];
}

export interface AnalyticsData {
  totals: {
    gmvReleased: string;
    commission: string;
    sellerNet: string;
    releasedOrders: number;
    escrowHeld: string;
    refundedTotal: string;
    paidOut: string;
    averageOrderValue: string;
  };
  statusBreakdown: { status: OrderStatus; count: number; total: string }[];
  categoryBreakdown: {
    categorySlug: string;
    categoryName: string;
    units: number;
    gmv: string;
    commission: string;
  }[];
  topSellers: { sellerId: string; storeName: string; gmv: string; commission: string; orders: number }[];
  monthly: { month: string; gmv: string; commission: string; orders: number }[];
}

export interface AuditLogRow {
  id: string;
  actorName: string | null;
  actorEmail: string | null;
  actorRole: UserRole | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata: string | null;
  ipAddress: string | null;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Payment accounts & admin notifications
// ---------------------------------------------------------------------------

export interface PaymentAccountView {
  id: string;
  provider: string;
  accountName: string;
  accountNumber: string;
  isVisible: boolean;
}

/** What the bell in the dashboard top bar shows. */
export interface NotificationFeed {
  unread: number;
  items: {
    id: string;
    title: string;
    body: string;
    href: string;
    createdAt: string;
    unread: boolean;
  }[];
}

export type SellerEscrowGroup = "pending" | "freed" | "refunded";

export interface SellerEscrowView {
  totals: Record<SellerEscrowGroup, { amount: string; count: number }>;
  items: {
    id: string;
    title: string;
    orderNumber: string;
    buyerName: string;
    earning: string;
    paidAt: string | null;
    status: EscrowStatus;
    releaseDueAt: string | null;
    /** When the money was freed or refunded. */
    settledAt: string | null;
    releaseMode: EscrowReleaseMode | null;
  }[];
}

/** Raw file asset reference returned by POST /api/upload. */
export interface UploadedFileRef {
  fileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  purpose: FilePurpose;
}
