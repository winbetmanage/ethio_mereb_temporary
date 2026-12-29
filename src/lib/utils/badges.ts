/**
 * Display helpers: status → tone/label maps, seller badge calculation, date and
 * file-size formatting. Isomorphic (safe in Client Components).
 */
import { PRODUCT_TYPES } from "@/config/marketplace";
import type {
  DisputeReason,
  DisputeStatus,
  EscrowStatus,
  FilePurpose,
  KycStatus,
  OrderEventType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PayoutStatus,
  ProductStatus,
  ProductType,
  ReportStatus,
  SellerLedgerEntryType,
  SellerStatus,
} from "@/types";
import { getNewSellerWindowEndsAt, isWithinNewSellerWindow } from "./pricing";

export type Tone = "brand" | "success" | "warning" | "danger" | "info" | "neutral" | "accent" | "gold";

export interface StatusMeta {
  label: string;
  tone: Tone;
  description?: string;
}

// ---------------------------------------------------------------------------
// Order / escrow / payment
// ---------------------------------------------------------------------------

export const ORDER_STATUS_META: Record<OrderStatus, StatusMeta> = {
  AWAITING_PAYMENT: {
    label: "Pending verification",
    tone: "neutral",
    description: "Order placed. Submit your manual payment proof so an admin can verify it.",
  },
  PAYMENT_UNDER_REVIEW: {
    label: "Payment under review",
    tone: "warning",
    description: "An admin is checking your payment.",
  },
  PAID_IN_ESCROW: {
    label: "Paid · In escrow",
    tone: "brand",
    description: "Payment confirmed and held in escrow while the seller delivers.",
  },
  DELIVERED: {
    label: "Delivered",
    tone: "info",
    description: "Everything is delivered. The buyer can confirm, or ask for a refund until the escrow time ends.",
  },
  COMPLETED: {
    label: "Completed · Released",
    tone: "success",
    description: "You confirmed delivery. Escrow funds were released to the seller.",
  },
  DISPUTED: {
    label: "Refund requested",
    tone: "danger",
    description: "The money is on hold until an admin decides.",
  },
  REFUNDED: {
    label: "Refunded",
    tone: "neutral",
    description: "The payment was refunded to the buyer.",
  },
  PAYMENT_REJECTED: {
    label: "Payment rejected",
    tone: "danger",
    description: "Your payment proof could not be verified. Submit a new proof to continue.",
  },
  CANCELLED: {
    label: "Cancelled",
    tone: "neutral",
    description: "This order was cancelled.",
  },
};

export const PAYMENT_STATUS_META: Record<PaymentStatus, StatusMeta> = {
  PENDING: { label: "Pending review", tone: "warning" },
  APPROVED: { label: "Approved", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
};

export const ESCROW_STATUS_META: Record<EscrowStatus, StatusMeta> = {
  HELD: { label: "Held in escrow", tone: "brand" },
  RELEASED: { label: "Released to seller", tone: "success" },
  REFUNDED: { label: "Refunded to buyer", tone: "neutral" },
  FROZEN: { label: "Frozen (dispute)", tone: "danger" },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  TELEBIRR: "Telebirr",
  CBE_BIRR: "CBE Birr",
  BANK_TRANSFER: "Bank Transfer",
  CHAPA: "Chapa",
  STRIPE: "Stripe (card)",
  TELEBIRR_AUTO: "Telebirr (automatic)",
  MPESA: "M-Pesa",
};

export const ORDER_EVENT_META: Record<OrderEventType, { label: string; tone: Tone }> = {
  ORDER_PLACED: { label: "Order placed", tone: "neutral" },
  PAYMENT_PROOF_SUBMITTED: { label: "Payment proof submitted", tone: "info" },
  PAYMENT_APPROVED: { label: "Payment approved", tone: "success" },
  PAYMENT_REJECTED: { label: "Payment rejected", tone: "danger" },
  ITEM_DELIVERED: { label: "Item delivered", tone: "info" },
  ORDER_DELIVERED: { label: "Order delivered", tone: "info" },
  ORDER_CONFIRMED: { label: "Delivery confirmed", tone: "success" },
  ESCROW_RELEASED: { label: "Escrow released", tone: "success" },
  DISPUTE_OPENED: { label: "Refund requested", tone: "danger" },
  DISPUTE_RESOLVED: { label: "Refund request decided", tone: "brand" },
  ORDER_REFUNDED: { label: "Order refunded", tone: "neutral" },
  ORDER_CANCELLED: { label: "Order cancelled", tone: "neutral" },
};

// ---------------------------------------------------------------------------
// Catalog / seller
// ---------------------------------------------------------------------------

export const PRODUCT_STATUS_META: Record<ProductStatus, StatusMeta> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  PENDING_REVIEW: { label: "Pending review", tone: "warning" },
  APPROVED: { label: "Live", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
  CHANGES_REQUESTED: { label: "Changes requested", tone: "accent" },
  ARCHIVED: { label: "Archived", tone: "neutral" },
  SUSPENDED: { label: "Suspended", tone: "danger" },
};

export const PRODUCT_TYPE_META: Record<ProductType, StatusMeta & { shortLabel: string; instantDelivery: boolean }> = {
  DIGITAL_DOWNLOAD: {
    label: "Digital Download",
    shortLabel: "Digital",
    tone: "brand",
    instantDelivery: true,
    description: PRODUCT_TYPES[0].description,
  },
  SERVICE_PACK: {
    label: "Service Pack",
    shortLabel: "Service",
    tone: "info",
    instantDelivery: false,
    description: PRODUCT_TYPES[1].description,
  },
  WEBSITE_PACK: {
    label: "Website Pack",
    shortLabel: "Website",
    tone: "gold",
    instantDelivery: false,
    description: PRODUCT_TYPES[2].description,
  },
  PREORDER: {
    label: "Preorder",
    shortLabel: "Preorder",
    tone: "accent",
    instantDelivery: false,
    description: PRODUCT_TYPES[3].description,
  },
};

export function isInstantDeliveryType(type: ProductType): boolean {
  return type === "DIGITAL_DOWNLOAD";
}

export const SELLER_STATUS_META: Record<SellerStatus, StatusMeta> = {
  PENDING: { label: "Application pending", tone: "warning" },
  APPROVED: { label: "Approved seller", tone: "success" },
  REJECTED: { label: "Application rejected", tone: "danger" },
  SUSPENDED: { label: "Suspended", tone: "danger" },
};

export const KYC_STATUS_META: Record<KycStatus, StatusMeta> = {
  NOT_REQUIRED: { label: "KYC not required yet", tone: "neutral" },
  PENDING: { label: "KYC under review", tone: "warning" },
  VERIFIED: { label: "KYC verified", tone: "success" },
  REJECTED: { label: "KYC rejected", tone: "danger" },
};

export const FILE_PURPOSE_META: Record<FilePurpose, StatusMeta> = {
  PAYMENT_RECEIPT: { label: "Payment receipt", tone: "info" },
  PRODUCT_FILE: { label: "Product file", tone: "brand" },
  KYC_DOCUMENT: { label: "KYC document", tone: "gold" },
  ORDER_DELIVERABLE: { label: "Order deliverable", tone: "brand" },
  DISPUTE_EVIDENCE: { label: "Refund evidence", tone: "danger" },
};

// ---------------------------------------------------------------------------
// Payouts / disputes / reports
// ---------------------------------------------------------------------------

export const PAYOUT_STATUS_META: Record<PayoutStatus, StatusMeta> = {
  REQUESTED: { label: "Requested", tone: "warning" },
  APPROVED: { label: "Approved · in weekly batch", tone: "info" },
  PAID: { label: "Paid", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
};

export const LEDGER_ENTRY_META: Record<SellerLedgerEntryType, StatusMeta> = {
  ESCROW_HOLD: { label: "Earnings held in escrow", tone: "info" },
  ESCROW_RELEASED: { label: "Escrow released to available", tone: "success" },
  ESCROW_REFUNDED: { label: "Escrow refunded to buyer", tone: "danger" },
  PAYOUT_REQUESTED: { label: "Payout requested", tone: "warning" },
  PAYOUT_PAID: { label: "Payout paid", tone: "success" },
  PAYOUT_REJECTED: { label: "Payout rejected · funds returned", tone: "neutral" },
  ADJUSTMENT: { label: "Manual adjustment", tone: "neutral" },
};

export const DISPUTE_STATUS_META: Record<DisputeStatus, StatusMeta> = {
  OPEN: { label: "Waiting for a decision", tone: "danger" },
  UNDER_REVIEW: { label: "Under review", tone: "warning" },
  RESOLVED_REFUND_BUYER: { label: "Buyer refunded", tone: "brand" },
  RESOLVED_RELEASE_SELLER: { label: "Seller paid", tone: "success" },
};

export const DISPUTE_REASON_LABELS: Record<DisputeReason, string> = {
  ITEM_NOT_DELIVERED: "Item was never delivered",
  NOT_AS_DESCRIBED: "Item is not as described",
  UNAUTHORIZED_OR_DUPLICATE_PAYMENT: "Unauthorized or duplicate payment",
  SERVICE_INCOMPLETE: "Service work is incomplete",
  OTHER: "Something else",
};

export const REPORT_STATUS_META: Record<ReportStatus, StatusMeta> = {
  OPEN: { label: "Open", tone: "warning" },
  RESOLVED: { label: "Resolved", tone: "success" },
  DISMISSED: { label: "Dismissed", tone: "neutral" },
};

// ---------------------------------------------------------------------------
// Seller badges
// ---------------------------------------------------------------------------

export interface SellerBadgeInput {
  approvedAt?: Date | string | null;
  kycStatus?: KycStatus | null;
  ratingAvg?: number | string | null;
  ratingCount?: number | null;
  completedSalesCount?: number | null;
}

export interface SellerBadge {
  key: "verified" | "new" | "top_rated" | "established";
  label: string;
  tone: Tone;
  description: string;
}

/**
 * Derive public trust badges for a seller from real profile signals only —
 * no vanity metrics. Order: verified, top rated, established, new.
 */
export function getSellerBadges(seller: SellerBadgeInput, now: Date = new Date()): SellerBadge[] {
  const badges: SellerBadge[] = [];
  const ratingAvg = Number(seller.ratingAvg ?? 0);
  const ratingCount = seller.ratingCount ?? 0;
  const completedSales = seller.completedSalesCount ?? 0;

  if (seller.kycStatus === "VERIFIED") {
    badges.push({
      key: "verified",
      label: "Verified seller",
      tone: "brand",
      description: "Identity and payout details verified by Ethiomereb.",
    });
  }
  if (ratingCount >= 5 && ratingAvg >= 4.8) {
    badges.push({
      key: "top_rated",
      label: "Top rated",
      tone: "gold",
      description: "Rated 4.8+ across at least 5 verified orders.",
    });
  }
  if (completedSales >= 10) {
    badges.push({
      key: "established",
      label: "Established",
      tone: "info",
      description: "10+ completed orders released through escrow.",
    });
  }
  if (isWithinNewSellerWindow(seller.approvedAt, now)) {
    badges.push({
      key: "new",
      label: "New seller",
      tone: "accent",
      description: "Joined recently.",
    });
  }
  return badges;
}

export { getNewSellerWindowEndsAt };

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

const ADDIS_TZ = "Africa/Addis_Ababa";

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: ADDIS_TZ,
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: ADDIS_TZ,
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** "05 Jan 2026" in East Africa Time (stable across server/client rendering). */
export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return dateFormatter.format(date);
}

/** "05 Jan 2026, 14:30" in East Africa Time. */
export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return dateTimeFormatter.format(date).replace(",", " ·");
}

/** Human readable file size: 1536 → "1.5 KB". */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** exponent;
  return `${exponent === 0 ? value : value.toFixed(value >= 10 ? 1 : 2)} ${units[exponent]}`;
}

/** Mask an account / phone number for public or semi-public display. */
export function maskIdentifier(value: string | null | undefined, visible = 4): string {
  if (!value) return "—";
  const clean = value.trim();
  if (clean.length <= visible) return clean;
  return `${"•".repeat(Math.min(6, clean.length - visible))}${clean.slice(-visible)}`;
}

/** Files the browser can show by itself, so buyers can read them without downloading. */
export function canReadInline(mimeType: string): boolean {
  return mimeType === "application/pdf" || ["image/jpeg", "image/png", "image/webp"].includes(mimeType);
}
