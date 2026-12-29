/**
 * Feature flags for capabilities that are architected but intentionally NOT
 * enabled in the MVP. Flip a flag only after the corresponding extension point
 * is implemented and tested.
 *
 * Extension points already in place:
 *  - automatedPayments : PaymentMethod.CHAPA/STRIPE/TELEBIRR_AUTO, Payment.providerPaymentId,
 *                        PaymentWebhookEvent table, /api/webhooks/payments route.
 *  - memberships       : User.membershipTier / membershipExpiresAt, MembershipTier enum.
 *  - i18n              : User.locale, SUPPORTED_LOCALES below, locale-aware config copy.
 *  - printOnDemand     : OrderItem.printOnDemandStatus, PrintOnDemandStatus enum.
 *  - faqChatbot        : policy pages + FAQ copy in this repo act as the grounding corpus.
 */

export const LOCALES = [
  { code: "en", label: "English", nativeLabel: "English", dir: "ltr" },
  { code: "am", label: "Amharic", nativeLabel: "አማርኛ", dir: "ltr" },
  { code: "om", label: "Afaan Oromoo", nativeLabel: "Afaan Oromoo", dir: "ltr" },
  { code: "ti", label: "Tigrinya", nativeLabel: "ትግርኛ", dir: "ltr" },
] as const;

export type LocaleCode = (typeof LOCALES)[number]["code"];
export const SUPPORTED_LOCALES: readonly LocaleCode[] = LOCALES.map((locale) => locale.code);
export const DEFAULT_LOCALE: LocaleCode = "en";

export const FEATURE_FLAGS = {
  automatedPayments: {
    enabled: false,
    description: "Automated payment collection & webhook confirmation via Chapa, Telebirr and Stripe.",
    providers: ["CHAPA", "TELEBIRR_AUTO", "STRIPE"] as const,
  },
  memberships: {
    enabled: false,
    description: "Ethiomereb Plus / Pro memberships (reduced commission, featured placement, priority support).",
    tiers: ["PLUS", "PRO"] as const,
  },
  i18n: {
    enabled: false,
    description: "Localised storefront and dashboards for English, Amharic, Afaan Oromoo and Tigrinya.",
    locales: SUPPORTED_LOCALES,
  },
  printOnDemand: {
    enabled: false,
    description: "Print-on-demand fulfilment tracking for physical merchandise tied to digital designs.",
  },
  faqChatbot: {
    enabled: false,
    description: "Policy-grounded FAQ chatbot answering buyer and seller questions from Ethiomereb policy content only.",
  },
} as const;

export type FeatureFlagKey = keyof typeof FEATURE_FLAGS;

export function isFeatureEnabled(flag: FeatureFlagKey): boolean {
  return FEATURE_FLAGS[flag].enabled;
}
