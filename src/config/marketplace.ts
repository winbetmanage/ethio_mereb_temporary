/**
 * Ethiomereb — single source of truth for frozen marketplace business rules.
 *
 * Every commission calculation, threshold check and policy page must read from
 * this file. Values are intentionally `as const` (compile-time literal types) so
 * that a rule change is a deliberate, reviewable edit in one place.
 *
 * Money units: ETB. Rates are decimal fractions (0.12 = 12%).
 */

export const MARKETPLACE_RULES = {
  brand: {
    name: "Ethiomereb",
    tagline: "Digital products. Fair pay. Protected by escrow.",
    supportLine: "A trusted marketplace for Ethiopia.",
    colors: {
      primary: "#059669",
      primaryDark: "#047857",
      primaryLight: "#d1fae5",
      accentAmber: "#f59e0b",
      dangerRed: "#dc2626",
      logoGold: "#d4a017",
    },
  },

  currency: {
    code: "ETB",
    symbol: "ETB",
    locale: "en-ET",
    decimalPlaces: 2,
  },

  /**
   * Commission is deducted from the seller's line total at order time and
   * snapshotted on every OrderItem (commissionRate, platformFee, sellerEarning).
   * The buyer always pays the listed price — no buyer-side service fee in MVP.
   */
  // Starting values: admins change the rates under Settings. Read them with getMarketplaceRules().
  commission: {
    standardRate: 0.12,
    newSellerRate: 0.08,
    newSellerWindowDays: 90,
    feeBearer: "SELLER",
  },

  listing: {
    feeEtb: 0, // Listing is free.
  },

  pricing: {
    minProductPriceEtb: 49,
    maxProductPriceEtb: 250_000,
    minQuantityPerItem: 1,
    maxQuantityPerItem: 5,
  },

  payouts: {
    schedule: "WEEKLY", // Seller payout batches are processed weekly by admins.
    minAmountEtb: 500,
    currency: "ETB",
    maxPendingRequestsPerSeller: 1,
  },

  /**
   * KYC verification is triggered when EITHER threshold is reached, whichever
   * comes first. `payoutCountThreshold: 3` means the 3rd payout request requires
   * a VERIFIED KYC submission (1st and 2nd are allowed without KYC unless the
   * lifetime sales threshold has already been crossed).
   */
  kyc: {
    lifetimeSalesThresholdEtb: 5_000,
    payoutCountThreshold: 3,
  },

  /**
   * Funds are held in escrow from the moment an admin confirms the buyer's manual
   * payment. Once the whole order is delivered, the buyer has this long to confirm
   * or ask for a refund; otherwise the escrow becomes auto-release eligible.
   */
  escrow: {
    holdHours: 168, // Starting value: admins change it under Settings.
    autoReleaseEnabled: true,
  },

  reviews: {
    minRating: 1,
    maxRating: 5,
    requireCompletedOrder: true,
  },

  /**
   * Tax placeholder. MVP prices are treated as VAT-inclusive and no separate tax
   * line is charged at checkout. Kept here so invoicing can be added without
   * touching pricing logic in services.
   */
  tax: {
    vatRate: 0.15,
    pricesIncludeVat: true,
    vatRegistrationNumber: null as string | null,
  },
} as const;


/** Human metadata for the product types the catalog supports. */
export const PRODUCT_TYPES = [
  {
    value: "DIGITAL_DOWNLOAD",
    label: "Digital Download",
    shortLabel: "Digital",
    description: "Files unlocked for download as soon as the payment is confirmed and funds enter escrow.",
    instantDelivery: true,
    requiresScope: false,
    requiresProductFiles: true,
  },
  {
    value: "SERVICE_PACK",
    label: "Service Pack",
    shortLabel: "Service",
    description: "A fixed-scope service delivered by the seller after payment confirmation.",
    instantDelivery: false,
    requiresScope: true,
    requiresProductFiles: false,
  },
  {
    value: "WEBSITE_PACK",
    label: "Website Pack",
    shortLabel: "Website",
    description: "A fixed-scope website build with a defined page count and feature list.",
    instantDelivery: false,
    requiresScope: true,
    requiresProductFiles: false,
  },
  {
    value: "PREORDER",
    label: "Preorder",
    shortLabel: "Preorder",
    description: "Reserve an upcoming product now; the seller delivers it on or before the release date.",
    instantDelivery: false,
    requiresScope: true,
    requiresProductFiles: false,
  },
] as const;

export type ProductTypeValue = (typeof PRODUCT_TYPES)[number]["value"];

export const PRODUCT_TYPE_VALUES = PRODUCT_TYPES.map((type) => type.value) as [
  ProductTypeValue,
  ...ProductTypeValue[],
];

/** Per-purpose upload limits enforced by /api/upload. */
export const UPLOAD_RULES = {
  PAYMENT_RECEIPT: {
    maxBytes: 5 * 1024 * 1024,
    mimeTypes: ["image/jpeg", "image/png", "image/webp"],
    extensions: [".jpg", ".jpeg", ".png", ".webp"],
  },
  PRODUCT_FILE: {
    maxBytes: 200 * 1024 * 1024,
    mimeTypes: [
      "application/pdf",
      "application/zip",
      "application/x-zip-compressed",
      "application/x-rar-compressed",
      "application/x-7z-compressed",
      "application/octet-stream",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-powerpoint",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/svg+xml",
      "video/mp4",
      "audio/mpeg",
      "text/plain",
      "text/csv",
    ],
    extensions: [
      ".pdf", ".zip", ".rar", ".7z", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx",
      ".jpg", ".jpeg", ".png", ".webp", ".svg", ".mp4", ".mp3", ".txt", ".csv",
    ],
  },
  KYC_DOCUMENT: {
    maxBytes: 10 * 1024 * 1024,
    mimeTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
    extensions: [".jpg", ".jpeg", ".png", ".webp", ".pdf"],
  },
  ORDER_DELIVERABLE: {
    maxBytes: 100 * 1024 * 1024,
    mimeTypes: [
      "application/pdf",
      "application/zip",
      "application/x-zip-compressed",
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/svg+xml",
      "video/mp4",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain",
      "text/uri-list",
    ],
    extensions: [".pdf", ".zip", ".jpg", ".jpeg", ".png", ".webp", ".svg", ".mp4", ".doc", ".docx", ".txt", ".url"],
  },
  DISPUTE_EVIDENCE: {
    maxBytes: 10 * 1024 * 1024,
    mimeTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf", "video/mp4", "text/plain"],
    extensions: [".jpg", ".jpeg", ".png", ".webp", ".pdf", ".mp4", ".txt"],
  },
} as const;

export type UploadPurpose = keyof typeof UPLOAD_RULES;

export const UPLOAD_PURPOSES = Object.keys(UPLOAD_RULES) as UploadPurpose[];

/** PlatformConfig keys seeded by prisma/seed.ts and read by settings.service. */
export const PLATFORM_CONFIG_KEYS = {
  escrowHoldHours: "escrow.holdHours",
  commissionRate: "commission.standardRate",
  newSellerCommissionRate: "commission.newSellerRate",
  payoutAccountTypes: "payouts.accountTypes",
  supportEmail: "support.email",
  supportPhone: "support.phone",
} as const;

/** Account types offered to admins; they can also type another name. */
export const PAYMENT_ACCOUNT_TYPES = [
  "Telebirr",
  "M-Pesa",
  "CBE Birr",
  "CBE",
  "Awash Bank",
  "Bank of Abyssinia",
  "Dashen Bank",
  "Cooperative Bank of Oromia",
  "Hibret Bank",
  "Nib Bank",
  "Wegagen Bank",
  "Zemen Bank",
] as const;

/** Limits for the values admins set. */
export const SETTINGS_LIMITS = {
  minHoldHours: 1,
  maxHoldHours: 2160, // 90 days
  maxCommissionPercent: 50,
  maxPayoutTypes: 20,
} as const;
