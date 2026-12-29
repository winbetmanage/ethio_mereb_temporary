/**
 * Values admins change at any time: escrow time, commission and the accounts
 * buyers pay to. Money code reads them from the database with the functions
 * that take a client; pages read the cached copy from getMarketplaceRules().
 */
import { unstable_cache } from "next/cache";
import type { Prisma } from "@prisma/client";
import { MARKETPLACE_RULES, PLATFORM_CONFIG_KEYS, SETTINGS_LIMITS } from "@/config/marketplace";
import { prisma } from "@/lib/db/prisma";
import { formatDuration, formatDurationAdjective } from "@/lib/utils/duration";
import { formatPercent } from "@/lib/utils/money";
import type { CommissionRates } from "@/lib/utils/pricing";
import type { PaymentAccountInput } from "@/lib/validators/settings.schema";
import { DomainError, type PaymentAccountView } from "@/types";
import { AUDIT_ACTIONS, writeAuditLog } from "./audit.service";

type Db = Prisma.TransactionClient;

/** Cache tag cleared whenever an admin saves a setting or an account. */
export const SETTINGS_TAG = "marketplace-settings";

const RULE_KEYS = [
  PLATFORM_CONFIG_KEYS.escrowHoldHours,
  PLATFORM_CONFIG_KEYS.commissionRate,
  PLATFORM_CONFIG_KEYS.newSellerCommissionRate,
];

/** Account types sellers can be paid to, until an admin changes the list. */
const DEFAULT_PAYOUT_TYPES = ["Telebirr", "CBE"];

export interface LiveSettings extends CommissionRates {
  holdHours: number;
}

function numberOr(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? value : fallback;
}

/** Current settings straight from the database. */
export async function readSettings(db: Db = prisma): Promise<LiveSettings> {
  const rows = await db.platformConfig.findMany({ where: { key: { in: RULE_KEYS } }, select: { key: true, value: true } });
  const values = new Map(rows.map((row) => [row.key, row.value]));
  const maxRate = SETTINGS_LIMITS.maxCommissionPercent / 100;
  const standardRate = numberOr(
    values.get(PLATFORM_CONFIG_KEYS.commissionRate),
    MARKETPLACE_RULES.commission.standardRate,
    0,
    maxRate,
  );
  return {
    holdHours: numberOr(
      values.get(PLATFORM_CONFIG_KEYS.escrowHoldHours),
      MARKETPLACE_RULES.escrow.holdHours,
      SETTINGS_LIMITS.minHoldHours,
      SETTINGS_LIMITS.maxHoldHours,
    ),
    standardRate,
    newSellerRate: Math.min(
      standardRate,
      numberOr(values.get(PLATFORM_CONFIG_KEYS.newSellerCommissionRate), MARKETPLACE_RULES.commission.newSellerRate, 0, maxRate),
    ),
  };
}

/** Account types sellers can choose for their payouts. */
export async function readPayoutTypes(db: Db = prisma): Promise<string[]> {
  const row = await db.platformConfig.findUnique({
    where: { key: PLATFORM_CONFIG_KEYS.payoutAccountTypes },
    select: { value: true },
  });
  return Array.isArray(row?.value)
    ? row.value.filter((name): name is string => typeof name === "string")
    : DEFAULT_PAYOUT_TYPES;
}

/** "Telebirr, CBE or Awash Bank". */
const orList = (names: string[], fallback: string) =>
  names.length > 0
    ? new Intl.ListFormat("en", { type: "disjunction" }).format(names).replace(/, or /, " or ")
    : fallback;

const cachedSettings = unstable_cache(
  async () => {
    const [settings, payoutTypes, accounts] = await Promise.all([
      readSettings(),
      readPayoutTypes(),
      prisma.paymentAccount.findMany({
        where: { isVisible: true },
        orderBy: { createdAt: "asc" },
        select: { provider: true },
      }),
    ]);
    return { settings, payoutTypes, providers: Array.from(new Set(accounts.map((account) => account.provider))) };
  },
  [SETTINGS_TAG, "payout-types"],
  { tags: [SETTINGS_TAG], revalidate: 300 },
);

/** The marketplace rules with the admin's live values, plus ready-made wording for pages. */
export async function getMarketplaceRules() {
  const { settings, providers, payoutTypes } = await cachedSettings();
  const { newSellerWindowDays } = MARKETPLACE_RULES.commission;
  const hasNewSellerRate = settings.newSellerRate < settings.standardRate;
  const standard = formatPercent(settings.standardRate);
  const newSeller = formatPercent(settings.newSellerRate);

  return {
    ...MARKETPLACE_RULES,
    commission: {
      ...MARKETPLACE_RULES.commission,
      standardRate: settings.standardRate,
      newSellerRate: settings.newSellerRate,
      hasNewSellerRate,
      /** "8% for your first 90 days, then 12%" or "12%". */
      summary: hasNewSellerRate ? `${newSeller} for your first ${newSellerWindowDays} days, then ${standard}` : standard,
    },
    escrow: {
      ...MARKETPLACE_RULES.escrow,
      holdHours: settings.holdHours,
      /** "7 days" or "36 hours". */
      holdText: formatDuration(settings.holdHours),
      /** "7-day" or "36-hour". */
      holdAdjective: formatDurationAdjective(settings.holdHours),
    },
    payment: {
      providers,
      /** "Telebirr, CBE or Awash Bank". */
      text: orList(providers, "mobile money or bank transfer"),
    },
    payouts: {
      ...MARKETPLACE_RULES.payouts,
      /** Where sellers can be paid: "Telebirr or CBE". */
      accountText: orList(payoutTypes, "mobile money or bank transfer"),
    },
  };
}
export type MarketplaceRules = Awaited<ReturnType<typeof getMarketplaceRules>>;

/** Public support contacts. */
export async function getSupportContact(): Promise<{ email: string; phone: string }> {
  const rows = await prisma.platformConfig.findMany({
    where: { key: { in: [PLATFORM_CONFIG_KEYS.supportEmail, PLATFORM_CONFIG_KEYS.supportPhone] } },
  });
  const read = (key: string) => {
    const value = rows.find((row) => row.key === key)?.value;
    return typeof value === "string" ? value : "";
  };
  return { email: read(PLATFORM_CONFIG_KEYS.supportEmail), phone: read(PLATFORM_CONFIG_KEYS.supportPhone) };
}

// ---------------------------------------------------------------------------
// Saving settings
// ---------------------------------------------------------------------------

async function saveValues(adminId: string, values: Record<string, number | string[]>, summary: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const keys = Object.keys(values);
    const before = await tx.platformConfig.findMany({ where: { key: { in: keys } }, select: { key: true, value: true } });
    for (const [key, value] of Object.entries(values)) {
      await tx.platformConfig.upsert({
        where: { key },
        create: { key, value, isPublic: true, updatedById: adminId },
        update: { value, updatedById: adminId },
      });
    }
    await writeAuditLog(
      {
        actor: { id: adminId, role: "ADMIN" },
        action: AUDIT_ACTIONS.configUpdated,
        entityType: "PlatformConfig",
        entityId: keys[0],
        summary,
        metadata: { before: Object.fromEntries(before.map((row) => [row.key, row.value])), after: values },
      },
      tx,
    );
  });
}

export async function saveEscrowHours(adminId: string, hours: number): Promise<void> {
  await saveValues(
    adminId,
    { [PLATFORM_CONFIG_KEYS.escrowHoldHours]: hours },
    `Escrow time set to ${hours} hour${hours === 1 ? "" : "s"}`,
  );
}

export async function saveCommission(adminId: string, rates: CommissionRates): Promise<void> {
  await saveValues(
    adminId,
    {
      [PLATFORM_CONFIG_KEYS.commissionRate]: rates.standardRate,
      [PLATFORM_CONFIG_KEYS.newSellerCommissionRate]: rates.newSellerRate,
    },
    `Commission set to ${formatPercent(rates.standardRate)} (new sellers ${formatPercent(rates.newSellerRate)})`,
  );
}

/** Add or remove one account type sellers can be paid to. */
export async function changePayoutType(adminId: string, change: "add" | "remove", name: string): Promise<void> {
  const types = await readPayoutTypes();
  const same = (type: string) => type.toLowerCase() === name.toLowerCase();
  if (change === "add" && types.some(same)) {
    throw new DomainError("CONFLICT", `${name} is already in the list.`, { name: ["This type is already in the list."] });
  }
  if (change === "add" && types.length >= SETTINGS_LIMITS.maxPayoutTypes) {
    throw new DomainError("VALIDATION", `You can add up to ${SETTINGS_LIMITS.maxPayoutTypes} types.`);
  }
  await saveValues(
    adminId,
    { [PLATFORM_CONFIG_KEYS.payoutAccountTypes]: change === "add" ? [...types, name] : types.filter((type) => !same(type)) },
    change === "add" ? `Sellers can now be paid to ${name}` : `Sellers can no longer choose ${name} for payouts`,
  );
}

// ---------------------------------------------------------------------------
// Payment accounts
// ---------------------------------------------------------------------------

const ACCOUNT_SELECT = { id: true, provider: true, accountName: true, accountNumber: true, isVisible: true } as const;

/** Accounts buyers can pay to right now. */
export async function listVisiblePaymentAccounts(): Promise<PaymentAccountView[]> {
  return prisma.paymentAccount.findMany({
    where: { isVisible: true },
    orderBy: { createdAt: "asc" },
    select: ACCOUNT_SELECT,
  });
}

/** Every account, for the admin. */
export async function listPaymentAccounts(): Promise<PaymentAccountView[]> {
  return prisma.paymentAccount.findMany({ orderBy: { createdAt: "asc" }, select: ACCOUNT_SELECT });
}

const describe = (account: { provider: string; accountNumber: string; accountName: string }) =>
  `${account.provider} ${account.accountNumber} (${account.accountName})`;

export async function savePaymentAccount(adminId: string, input: PaymentAccountInput): Promise<void> {
  const { id, ...data } = input;
  await prisma.$transaction(async (tx) => {
    const duplicate = await tx.paymentAccount.findFirst({
      where: { provider: data.provider, accountNumber: data.accountNumber, ...(id ? { id: { not: id } } : {}) },
      select: { id: true },
    });
    if (duplicate) {
      throw new DomainError("CONFLICT", "This account is already in the list.", {
        accountNumber: ["This account is already in the list."],
      });
    }

    const before = id ? await tx.paymentAccount.findUnique({ where: { id }, select: ACCOUNT_SELECT }) : null;
    if (id && !before) throw new DomainError("NOT_FOUND", "This account no longer exists.");
    const account = id
      ? await tx.paymentAccount.update({ where: { id }, data, select: ACCOUNT_SELECT })
      : await tx.paymentAccount.create({ data, select: ACCOUNT_SELECT });

    await writeAuditLog(
      {
        actor: { id: adminId, role: "ADMIN" },
        action: id ? AUDIT_ACTIONS.paymentAccountUpdated : AUDIT_ACTIONS.paymentAccountAdded,
        entityType: "PaymentAccount",
        entityId: account.id,
        summary: before
          ? `Payment account changed from ${describe(before)} to ${describe(account)}`
          : `Payment account added: ${describe(account)}`,
        metadata: { before, after: account },
      },
      tx,
    );
  });
}

export async function setPaymentAccountVisibility(adminId: string, id: string, isVisible: boolean): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.paymentAccount.updateMany({ where: { id }, data: { isVisible } });
    if (count === 0) throw new DomainError("NOT_FOUND", "This account no longer exists.");
    const account = await tx.paymentAccount.findUniqueOrThrow({ where: { id }, select: ACCOUNT_SELECT });
    await writeAuditLog(
      {
        actor: { id: adminId, role: "ADMIN" },
        action: AUDIT_ACTIONS.paymentAccountUpdated,
        entityType: "PaymentAccount",
        entityId: id,
        summary: `Payment account ${isVisible ? "shown to" : "hidden from"} buyers: ${describe(account)}`,
      },
      tx,
    );
  });
}

export async function deletePaymentAccount(adminId: string, id: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const account = await tx.paymentAccount.findUnique({ where: { id }, select: ACCOUNT_SELECT });
    if (!account) throw new DomainError("NOT_FOUND", "This account no longer exists.");
    await tx.paymentAccount.delete({ where: { id } });
    await writeAuditLog(
      {
        actor: { id: adminId, role: "ADMIN" },
        action: AUDIT_ACTIONS.paymentAccountDeleted,
        entityType: "PaymentAccount",
        entityId: id,
        summary: `Payment account deleted: ${describe(account)}`,
        metadata: account,
      },
      tx,
    );
  });
}
