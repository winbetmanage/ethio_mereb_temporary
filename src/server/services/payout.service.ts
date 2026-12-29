/**
 * Seller payouts, balances, KYC and seller onboarding decisions.
 *
 * Money model (all balances live on SellerProfile, snapshotted in SellerLedgerEntry):
 *   escrowPendingBalance — seller earnings held in escrow for paid, undelivered orders
 *   availableBalance     — released earnings that can be withdrawn (minus reserved payouts)
 *   lifetimeSalesEtb     — gross value of escrow-released sales (KYC threshold)
 *
 * Payout rules (from MARKETPLACE_RULES):
 *   - Weekly batching, minimum ETB 500, one in-flight request at a time
 *   - KYC required once lifetime completed sales >= ETB 5,000 OR from the 3rd payout
 */
import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { MARKETPLACE_RULES } from "@/config/marketplace";
import { prisma } from "@/lib/db/prisma";
import { formatETB, isValidMoneyString, toDecimal, toMoneyString } from "@/lib/utils/money";
import type { PayoutAccountInput } from "@/lib/validators/settings.schema";
import {
  DomainError,
  type KycStatus,
  type PayoutStatus,
  type SellerBalanceView,
  type SellerStatus,
  type UserRole,
} from "@/types";
import {
  AUDIT_ACTIONS,
  writeAuditLog,
  type AuditActor,
  type DbClient,
} from "./audit.service";
import { notify } from "./notification.service";
import { readPayoutTypes } from "./settings.service";

export const KYC_ID_TYPES = [
  { value: "NATIONAL_ID", label: "Ethiopian National ID (Fayda)" },
  { value: "PASSPORT", label: "Passport" },
  { value: "DRIVERS_LICENSE", label: "Driver's licence" },
  { value: "KEBELE_ID", label: "Kebele / Woreda ID" },
] as const;

export type KycIdType = (typeof KYC_ID_TYPES)[number]["value"];

// ---------------------------------------------------------------------------
// Balances & KYC eligibility
// ---------------------------------------------------------------------------

interface SellerBalanceSource {
  status: SellerStatus;
  escrowPendingBalance: Prisma.Decimal | string;
  availableBalance: Prisma.Decimal | string;
  lifetimeSalesEtb: Prisma.Decimal | string;
  completedSalesCount: number;
  kycStatus: KycStatus;
}

interface PayoutLite {
  status: PayoutStatus;
  amount: Prisma.Decimal | string;
}

/**
 * Pure balance + payout-eligibility evaluation shared by seller and admin views.
 * `nonRejectedPayoutCount` counts every payout that was not rejected (requested,
 * approved or paid) — the next payout's sequence number is count + 1.
 */
export function evaluateSellerBalance(
  seller: SellerBalanceSource,
  payouts: PayoutLite[],
): SellerBalanceView {
  const escrowPending = toDecimal(seller.escrowPendingBalance);
  const available = toDecimal(seller.availableBalance);
  const lifetimeSales = toDecimal(seller.lifetimeSalesEtb);

  let totalPaidOut = toDecimal(0);
  let pendingPayoutTotal = toDecimal(0);
  let nonRejectedPayoutCount = 0;
  let hasPendingPayout = false;

  for (const payout of payouts) {
    const amount = toDecimal(payout.amount);
    if (payout.status === "PAID") totalPaidOut = totalPaidOut.plus(amount);
    if (payout.status === "REQUESTED" || payout.status === "APPROVED") {
      hasPendingPayout = true;
      pendingPayoutTotal = pendingPayoutTotal.plus(amount);
    }
    if (payout.status !== "REJECTED") nonRejectedPayoutCount += 1;
  }

  const minPayout = toDecimal(MARKETPLACE_RULES.payouts.minAmountEtb);
  const nextPayoutNumber = nonRejectedPayoutCount + 1;

  const salesThresholdReached = lifetimeSales.greaterThanOrEqualTo(
    MARKETPLACE_RULES.kyc.lifetimeSalesThresholdEtb,
  );
  const payoutCountThresholdReached =
    nextPayoutNumber >= MARKETPLACE_RULES.kyc.payoutCountThreshold;
  const kycVerified = seller.kycStatus === "VERIFIED";
  const kycRequired = (salesThresholdReached || payoutCountThresholdReached) && !kycVerified;

  let kycReason: string | null = null;
  if (kycRequired) {
    if (seller.kycStatus === "PENDING") {
      kycReason = "Your KYC submission is under review. Payouts unlock as soon as it is verified.";
    } else if (seller.kycStatus === "REJECTED") {
      kycReason = "Your KYC submission was rejected. Resubmit your documents to unlock payouts.";
    } else if (salesThresholdReached) {
      kycReason = `Lifetime completed sales have reached ${formatETB(MARKETPLACE_RULES.kyc.lifetimeSalesThresholdEtb)} — identity verification (KYC) is required before your next payout.`;
    } else {
      kycReason = `Payout #${nextPayoutNumber} requires identity verification (KYC). Verification is required from the ${MARKETPLACE_RULES.kyc.payoutCountThreshold}rd payout onward.`;
    }
  }

  let blockReason: string | null = null;
  if (seller.status !== "APPROVED") {
    blockReason = "Your seller account is not approved yet.";
  } else if (kycRequired) {
    blockReason = kycReason;
  } else if (hasPendingPayout && MARKETPLACE_RULES.payouts.maxPendingRequestsPerSeller <= 1) {
    blockReason = "You already have a payout request in progress. You can request again once it is paid.";
  } else if (available.lessThan(minPayout)) {
    blockReason = `Minimum payout is ${formatETB(MARKETPLACE_RULES.payouts.minAmountEtb)}. Your available balance is ${formatETB(available)}.`;
  }

  return {
    escrowPending: toMoneyString(escrowPending),
    available: toMoneyString(available),
    lifetimeSales: toMoneyString(lifetimeSales),
    completedSalesCount: seller.completedSalesCount,
    totalPaidOut: toMoneyString(totalPaidOut),
    pendingPayoutTotal: toMoneyString(pendingPayoutTotal),
    minPayout: toMoneyString(minPayout),
    maxRequestable: toMoneyString(available),
    payoutCount: payouts.filter((payout) => payout.status === "PAID").length,
    nonRejectedPayoutCount,
    kycStatus: seller.kycStatus,
    kycRequired,
    kycReason,
    canRequestPayout: blockReason === null && available.greaterThanOrEqualTo(minPayout),
    blockReason,
  };
}

/** Load a seller's live balance + KYC gate state. */
export async function getSellerBalanceView(
  sellerId: string,
  db: DbClient = prisma,
): Promise<SellerBalanceView> {
  const seller = await db.sellerProfile.findUnique({
    where: { id: sellerId },
    select: {
      status: true,
      escrowPendingBalance: true,
      availableBalance: true,
      lifetimeSalesEtb: true,
      completedSalesCount: true,
      kycStatus: true,
    },
  });
  if (!seller) throw new DomainError("NOT_FOUND", "Seller profile not found.");

  const payouts = await db.payout.findMany({
    where: { sellerId },
    select: { status: true, amount: true },
  });

  return evaluateSellerBalance(seller, payouts);
}

/**
 * Current weekly payout batch window: Monday 00:00 UTC → now.
 * Used for labelling admin batches; requests themselves can be made any day.
 */
export function getPayoutBatchWindow(now: Date = new Date()): { periodStart: Date; periodEnd: Date } {
  const daysSinceMonday = (now.getUTCDay() + 6) % 7;
  const periodStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysSinceMonday),
  );
  return { periodStart, periodEnd: now };
}

function generateReference(prefix: string, now: Date = new Date()): string {
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, "");
  return `${prefix}-${datePart}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

// ---------------------------------------------------------------------------
// Seller: where to send the money
// ---------------------------------------------------------------------------

/** Save the account a seller is paid to. The type must be one the admin allows. */
export async function savePayoutAccount(actor: { id: string; role: UserRole }, input: PayoutAccountInput): Promise<void> {
  await prisma.$transaction(async (tx) => {
    if (!(await readPayoutTypes(tx)).includes(input.provider)) {
      throw new DomainError("VALIDATION", "Choose an account type from the list.", {
        provider: ["Choose an account type from the list."],
      });
    }
    const seller = await tx.sellerProfile.update({
      where: { userId: actor.id },
      data: {
        payoutMethod: input.provider,
        payoutAccountName: input.accountName,
        payoutAccountNumber: input.accountNumber,
      },
      select: { id: true, storeName: true },
    });
    await writeAuditLog(
      {
        actor,
        action: AUDIT_ACTIONS.sellerUpdated,
        entityType: "SellerProfile",
        entityId: seller.id,
        summary: `${seller.storeName} set its payout account: ${input.provider} ${input.accountNumber} (${input.accountName})`,
      },
      tx,
    );
  });
}

// ---------------------------------------------------------------------------
// Seller: request a payout
// ---------------------------------------------------------------------------

export interface RequestPayoutInput {
  amount: string;
  note?: string;
}

export interface RequestPayoutResult {
  payoutId: string;
  payoutNumber: string;
  amount: string;
}

export async function requestPayout(
  actor: { id: string; role: UserRole },
  input: RequestPayoutInput,
): Promise<RequestPayoutResult> {
  const amountText = input.amount.trim();
  if (!isValidMoneyString(amountText)) {
    throw new DomainError("VALIDATION", "Enter a valid payout amount such as 500 or 1250.50.", {
      amount: ["Enter a valid amount."],
    });
  }
  const amount = toDecimal(amountText);
  const minPayout = toDecimal(MARKETPLACE_RULES.payouts.minAmountEtb);

  if (amount.lessThan(minPayout)) {
    throw new DomainError(
      "VALIDATION",
      `Minimum payout is ${formatETB(MARKETPLACE_RULES.payouts.minAmountEtb)}.`,
      { amount: [`Minimum payout is ETB ${toMoneyString(minPayout)}.`] },
    );
  }

  return prisma.$transaction(async (tx) => {
    // Two requests at once must not spend the same balance: the second waits here.
    await tx.$queryRaw`SELECT id FROM SellerProfile WHERE userId = ${actor.id} FOR UPDATE`;
    const seller = await tx.sellerProfile.findUnique({
      where: { userId: actor.id },
      select: {
        id: true,
        storeName: true,
        status: true,
        escrowPendingBalance: true,
        availableBalance: true,
        lifetimeSalesEtb: true,
        completedSalesCount: true,
        kycStatus: true,
        payoutMethod: true,
        payoutAccountName: true,
        payoutAccountNumber: true,
      },
    });
    if (!seller) throw new DomainError("FORBIDDEN", "Seller profile not found.");
    if (seller.status !== "APPROVED") {
      throw new DomainError("FORBIDDEN", "Your seller account is not approved yet.");
    }

    const { payoutMethod: method, payoutAccountName, payoutAccountNumber } = seller;
    if (!method || !payoutAccountName || !payoutAccountNumber) {
      throw new DomainError("INVALID_STATE", "Add your payout account first.");
    }
    if (!(await readPayoutTypes(tx)).includes(method)) {
      throw new DomainError("INVALID_STATE", `We can't pay to ${method} any more. Choose another payout account.`);
    }

    const payouts = await tx.payout.findMany({
      where: { sellerId: seller.id },
      select: { status: true, amount: true },
    });
    const balance = evaluateSellerBalance(seller, payouts);

    // 1) KYC gate (lifetime sales >= ETB 5,000 OR from the 3rd payout).
    if (balance.kycRequired) {
      throw new DomainError(
        "KYC_REQUIRED",
        balance.kycReason ?? "Identity verification (KYC) is required before requesting this payout.",
      );
    }

    // 2) One in-flight payout request at a time.
    const hasPendingPayout = payouts.some(
      (payout) => payout.status === "REQUESTED" || payout.status === "APPROVED",
    );
    if (hasPendingPayout && MARKETPLACE_RULES.payouts.maxPendingRequestsPerSeller <= 1) {
      throw new DomainError(
        "PAYOUT_LIMIT",
        "You already have a payout request in progress. You can request again once it is paid.",
      );
    }

    // 3) Minimum + available balance.
    if (amount.greaterThan(toDecimal(seller.availableBalance))) {
      throw new DomainError(
        "INSUFFICIENT_BALANCE",
        `Payout amount exceeds your available balance of ${formatETB(seller.availableBalance)}.`,
        { amount: ["Amount exceeds your available balance."] },
      );
    }

    const now = new Date();
    const payoutNumber = generateReference("PO", now);
    const window = getPayoutBatchWindow(now);

    const payout = await tx.payout.create({
      data: {
        payoutNumber,
        sellerId: seller.id,
        amount: toMoneyString(amount),
        currency: MARKETPLACE_RULES.payouts.currency,
        status: "REQUESTED",
        method,
        accountName: payoutAccountName,
        accountNumber: payoutAccountNumber,
        sellerNote: input.note?.trim() || null,
        periodStart: window.periodStart,
        periodEnd: window.periodEnd,
      },
      select: { id: true },
    });

    // Reserve the funds: they leave the withdrawable balance until paid or rejected.
    const updated = await tx.sellerProfile.update({
      where: { id: seller.id },
      data: { availableBalance: { decrement: toMoneyString(amount) } },
      select: { escrowPendingBalance: true, availableBalance: true },
    });

    await tx.sellerLedgerEntry.create({
      data: {
        sellerId: seller.id,
        type: "PAYOUT_REQUESTED",
        amount: toMoneyString(amount.negated()),
        pendingAfter: toMoneyString(updated.escrowPendingBalance),
        availableAfter: toMoneyString(updated.availableBalance),
        payoutId: payout.id,
        note: `Payout ${payoutNumber} requested — funds reserved for the weekly batch`,
      },
    });

    await writeAuditLog(
      {
        actor: { id: actor.id, role: actor.role },
        action: AUDIT_ACTIONS.payoutRequested,
        entityType: "Payout",
        entityId: payout.id,
        summary: `Payout ${payoutNumber} requested: ETB ${toMoneyString(amount)} via ${method}`,
        metadata: {
          payoutId: payout.id,
          payoutNumber,
          sellerId: seller.id,
          amount: toMoneyString(amount),
          method,
          payoutSequence: balance.nonRejectedPayoutCount + 1,
          kycVerified: seller.kycStatus === "VERIFIED",
        },
      },
      tx,
    );

    return { payoutId: payout.id, payoutNumber, amount: toMoneyString(amount) };
  });
}

// ---------------------------------------------------------------------------
// Admin: approve → mark paid (or reject and return funds)
// ---------------------------------------------------------------------------

export type PayoutDecision = "APPROVE" | "REJECT" | "MARK_PAID";

export interface ReviewPayoutInput {
  payoutId: string;
  decision: PayoutDecision;
  /** Payment reference — required when marking as PAID. */
  reference?: string;
  /** Reason shown to the seller — required when rejecting. */
  rejectionReason?: string;
  notes?: string;
}

export async function reviewPayout(
  adminId: string,
  input: ReviewPayoutInput,
): Promise<{ payoutId: string; status: PayoutStatus }> {
  return prisma.$transaction(async (tx) => {
    // Two decisions at once must not return the same money twice: the second waits here.
    await tx.$queryRaw`SELECT id FROM Payout WHERE id = ${input.payoutId} FOR UPDATE`;
    const payout = await tx.payout.findUnique({
      where: { id: input.payoutId },
      include: {
        seller: {
          select: { id: true, userId: true, escrowPendingBalance: true, availableBalance: true },
        },
      },
    });
    if (!payout) throw new DomainError("NOT_FOUND", "Payout request not found.");

    const actor: AuditActor = { id: adminId, role: "ADMIN" };
    const now = new Date();
    const adminNote = input.notes?.trim() || null;
    const amountText = formatETB(payout.amount);
    const tellSeller = (title: string, body: string) =>
      notify(tx, { userId: payout.seller.userId, title, body, href: "/seller-dashboard/payouts" });

    if (input.decision === "APPROVE") {
      if (payout.status !== "REQUESTED") {
        throw new DomainError("INVALID_STATE", "Only a requested payout can be approved.");
      }
      await tx.payout.update({
        where: { id: payout.id },
        data: { status: "APPROVED", reviewedById: adminId, reviewedAt: now, adminNote },
      });
      await tellSeller(`Your payout of ${amountText} is approved`, `We will send it to your ${payout.method} account.`);
      await writeAuditLog(
        {
          actor,
          action: AUDIT_ACTIONS.payoutApproved,
          entityType: "Payout",
          entityId: payout.id,
          summary: `Approved payout ${payout.payoutNumber} (ETB ${toMoneyString(payout.amount)}) for the weekly batch`,
          metadata: {
            payoutId: payout.id,
            payoutNumber: payout.payoutNumber,
            sellerId: payout.sellerId,
            amount: toMoneyString(payout.amount),
          },
        },
        tx,
      );
      return { payoutId: payout.id, status: "APPROVED" };
    }

    if (input.decision === "REJECT") {
      if (payout.status !== "REQUESTED" && payout.status !== "APPROVED") {
        throw new DomainError("INVALID_STATE", "Only a requested or approved payout can be rejected.");
      }
      const reason = (input.rejectionReason ?? "").trim();
      if (reason.length < 5) {
        throw new DomainError("VALIDATION", "Give the seller a clear reason for rejecting this payout.", {
          rejectionReason: ["Explain why the payout was rejected (at least 5 characters)."],
        });
      }

      await tx.payout.update({
        where: { id: payout.id },
        data: {
          status: "REJECTED",
          reviewedById: adminId,
          reviewedAt: now,
          rejectionReason: reason,
          adminNote,
        },
      });

      await tellSeller(`Your payout of ${amountText} was not approved`, `${reason} The money is back in your balance.`);

      // Return the reserved funds to the seller's available balance.
      const updated = await tx.sellerProfile.update({
        where: { id: payout.sellerId },
        data: { availableBalance: { increment: toMoneyString(payout.amount) } },
        select: { escrowPendingBalance: true, availableBalance: true },
      });

      await tx.sellerLedgerEntry.create({
        data: {
          sellerId: payout.sellerId,
          type: "PAYOUT_REJECTED",
          amount: toMoneyString(payout.amount),
          pendingAfter: toMoneyString(updated.escrowPendingBalance),
          availableAfter: toMoneyString(updated.availableBalance),
          payoutId: payout.id,
          note: `Payout ${payout.payoutNumber} rejected — funds returned to available balance`,
        },
      });

      await writeAuditLog(
        {
          actor,
          action: AUDIT_ACTIONS.payoutRejected,
          entityType: "Payout",
          entityId: payout.id,
          summary: `Rejected payout ${payout.payoutNumber} (ETB ${toMoneyString(payout.amount)}); funds returned to seller`,
          metadata: {
            payoutId: payout.id,
            payoutNumber: payout.payoutNumber,
            sellerId: payout.sellerId,
            amount: toMoneyString(payout.amount),
            reason,
          },
        },
        tx,
      );
      return { payoutId: payout.id, status: "REJECTED" };
    }

    // MARK_PAID — two-step control: a payout must be approved before it is paid.
    if (payout.status !== "APPROVED") {
      throw new DomainError("INVALID_STATE", "Approve the payout before marking it as paid.");
    }
    const reference = (input.reference ?? "").trim();
    if (reference.length < 3) {
      throw new DomainError("VALIDATION", "Enter the transfer or Telebirr reference used to pay the seller.", {
        reference: ["Enter the payout reference."],
      });
    }

    await tx.payout.update({
      where: { id: payout.id },
      data: {
        status: "PAID",
        paidAt: now,
        payoutReference: reference,
        adminNote: adminNote ?? payout.adminNote,
        reviewedById: payout.reviewedById ?? adminId,
        reviewedAt: payout.reviewedAt ?? now,
      },
    });

    await tellSeller(
      `We sent you ${amountText}`,
      `To your ${payout.method} account ${payout.accountNumber}. Reference: ${reference}`,
    );

    // Funds already left availableBalance when the payout was requested; this
    // entry simply closes the loop for the ledger.
    await tx.sellerLedgerEntry.create({
      data: {
        sellerId: payout.sellerId,
        type: "PAYOUT_PAID",
        amount: "0.00",
        pendingAfter: toMoneyString(payout.seller.escrowPendingBalance),
        availableAfter: toMoneyString(payout.seller.availableBalance),
        payoutId: payout.id,
        note: `Payout ${payout.payoutNumber} paid (ref ${reference})`,
      },
    });

    await writeAuditLog(
      {
        actor,
        action: AUDIT_ACTIONS.payoutPaid,
        entityType: "Payout",
        entityId: payout.id,
        summary: `Marked payout ${payout.payoutNumber} as paid (ETB ${toMoneyString(payout.amount)}, ref ${reference})`,
        metadata: {
          payoutId: payout.id,
          payoutNumber: payout.payoutNumber,
          sellerId: payout.sellerId,
          amount: toMoneyString(payout.amount),
          reference,
        },
      },
      tx,
    );

    return { payoutId: payout.id, status: "PAID" };
  });
}

// ---------------------------------------------------------------------------
// KYC submissions
// ---------------------------------------------------------------------------

export interface SubmitKycInput {
  legalName: string;
  idType: string;
  idNumber: string;
  documentFileId: string;
  businessLicenseFileId?: string;
}

export async function submitKyc(
  actor: { id: string; role: UserRole },
  input: SubmitKycInput,
): Promise<{ submissionId: string }> {
  const legalName = input.legalName.trim();
  const idNumber = input.idNumber.trim();
  const validIdType = KYC_ID_TYPES.some((type) => type.value === input.idType);
  if (!validIdType) {
    throw new DomainError("VALIDATION", "Choose a valid ID type.", { idType: ["Choose a valid ID type."] });
  }
  if (legalName.length < 3) {
    throw new DomainError("VALIDATION", "Enter the full legal name shown on your ID.", {
      legalName: ["Enter your full legal name."],
    });
  }
  if (idNumber.length < 4 || idNumber.length > 60) {
    throw new DomainError("VALIDATION", "Enter a valid ID number.", { idNumber: ["Enter a valid ID number."] });
  }

  return prisma.$transaction(async (tx) => {
    const seller = await tx.sellerProfile.findUnique({
      where: { userId: actor.id },
      select: { id: true, storeName: true, status: true, kycStatus: true },
    });
    if (!seller) throw new DomainError("FORBIDDEN", "Seller profile not found.");
    if (seller.status !== "APPROVED") {
      throw new DomainError("FORBIDDEN", "Your seller account is not approved yet.");
    }
    if (seller.kycStatus === "VERIFIED") {
      throw new DomainError("INVALID_STATE", "Your identity is already verified.");
    }
    if (seller.kycStatus === "PENDING") {
      throw new DomainError("CONFLICT", "Your KYC submission is already under review.");
    }

    const document = await tx.fileAsset.findUnique({ where: { id: input.documentFileId } });
    if (!document || document.purpose !== "KYC_DOCUMENT" || document.uploadedById !== actor.id) {
      throw new DomainError("VALIDATION", "Upload a valid ID document.", {
        documentFileId: ["Upload your ID document again."],
      });
    }

    let businessLicenseFileId: string | null = null;
    if (input.businessLicenseFileId) {
      const license = await tx.fileAsset.findUnique({ where: { id: input.businessLicenseFileId } });
      if (!license || license.purpose !== "KYC_DOCUMENT" || license.uploadedById !== actor.id) {
        throw new DomainError("VALIDATION", "The business licence upload is invalid. Please upload it again.", {
          businessLicenseFileId: ["Upload the business licence again."],
        });
      }
      businessLicenseFileId = license.id;
    }

    const submission = await tx.kycSubmission.create({
      data: {
        sellerId: seller.id,
        legalName,
        idType: input.idType,
        idNumber,
        documentFileId: document.id,
        businessLicenseFileId,
        status: "PENDING",
      },
      select: { id: true },
    });

    await tx.sellerProfile.update({
      where: { id: seller.id },
      data: { kycStatus: "PENDING", kycVerifiedAt: null },
    });

    await writeAuditLog(
      {
        actor: { id: actor.id, role: actor.role },
        action: AUDIT_ACTIONS.kycSubmitted,
        entityType: "KycSubmission",
        entityId: submission.id,
        summary: `KYC documents submitted by ${seller.storeName}`,
        metadata: {
          submissionId: submission.id,
          sellerId: seller.id,
          idType: input.idType,
          documentFileId: document.id,
          hasBusinessLicense: Boolean(businessLicenseFileId),
        },
      },
      tx,
    );

    return { submissionId: submission.id };
  });
}

export type KycDecision = "APPROVE" | "REJECT";

export interface ReviewKycInput {
  submissionId: string;
  decision: KycDecision;
  notes?: string;
}

export async function reviewKyc(
  adminId: string,
  input: ReviewKycInput,
): Promise<{ submissionId: string; sellerId: string; status: KycStatus }> {
  return prisma.$transaction(async (tx) => {
    const submission = await tx.kycSubmission.findUnique({
      where: { id: input.submissionId },
      include: { seller: { select: { id: true, storeName: true } } },
    });
    if (!submission) throw new DomainError("NOT_FOUND", "KYC submission not found.");
    if (submission.status !== "PENDING") {
      throw new DomainError("INVALID_STATE", "This KYC submission has already been reviewed.");
    }

    const notes = input.notes?.trim() ?? "";
    if (input.decision === "REJECT" && notes.length < 5) {
      throw new DomainError("VALIDATION", "Explain why the KYC submission was rejected so the seller can fix it.", {
        notes: ["Add a short note for the seller."],
      });
    }

    const now = new Date();
    const nextStatus: KycStatus = input.decision === "APPROVE" ? "VERIFIED" : "REJECTED";

    await tx.kycSubmission.update({
      where: { id: submission.id },
      data: {
        status: nextStatus,
        reviewNotes: notes || null,
        reviewedById: adminId,
        reviewedAt: now,
      },
    });

    await tx.sellerProfile.update({
      where: { id: submission.sellerId },
      data: {
        kycStatus: nextStatus,
        kycVerifiedAt: input.decision === "APPROVE" ? now : null,
      },
    });

    await writeAuditLog(
      {
        actor: { id: adminId, role: "ADMIN" },
        action: input.decision === "APPROVE" ? AUDIT_ACTIONS.kycApproved : AUDIT_ACTIONS.kycRejected,
        entityType: "KycSubmission",
        entityId: submission.id,
        summary: `${input.decision === "APPROVE" ? "Approved" : "Rejected"} KYC for ${submission.seller.storeName}`,
        metadata: {
          submissionId: submission.id,
          sellerId: submission.sellerId,
          status: nextStatus,
          notes,
        },
      },
      tx,
    );

    return { submissionId: submission.id, sellerId: submission.sellerId, status: nextStatus };
  });
}

// ---------------------------------------------------------------------------
// Seller application review
// ---------------------------------------------------------------------------

export interface ReviewSellerInput {
  sellerId: string;
  decision: "APPROVE" | "REJECT";
  notes?: string;
}

export async function reviewSellerApplication(
  adminId: string,
  input: ReviewSellerInput,
): Promise<{ sellerId: string; status: SellerStatus; userId: string }> {
  return prisma.$transaction(async (tx) => {
    const seller = await tx.sellerProfile.findUnique({
      where: { id: input.sellerId },
      include: { user: { select: { id: true, role: true, name: true } } },
    });
    if (!seller) throw new DomainError("NOT_FOUND", "Seller application not found.");
    if (seller.status !== "PENDING") {
      throw new DomainError("INVALID_STATE", "This seller application has already been reviewed.");
    }

    const notes = input.notes?.trim() ?? "";
    const now = new Date();

    if (input.decision === "REJECT") {
      if (notes.length < 5) {
        throw new DomainError("VALIDATION", "Explain why the application was rejected so the applicant can fix it.", {
          notes: ["Add a short note for the applicant."],
        });
      }
      await tx.sellerProfile.update({
        where: { id: seller.id },
        data: { status: "REJECTED", rejectionReason: notes },
      });
      await writeAuditLog(
        {
          actor: { id: adminId, role: "ADMIN" },
          action: AUDIT_ACTIONS.sellerRejected,
          entityType: "SellerProfile",
          entityId: seller.id,
          summary: `Rejected seller application: ${seller.storeName}`,
          metadata: { sellerId: seller.id, userId: seller.userId, notes },
        },
        tx,
      );
      return { sellerId: seller.id, status: "REJECTED", userId: seller.userId };
    }

    await tx.sellerProfile.update({
      where: { id: seller.id },
      data: { status: "APPROVED", approvedAt: now, rejectionReason: null },
    });

    // Promote the applicant to the SELLER role so they can access the seller dashboard.
    // (Admins keep their ADMIN role.)
    if (seller.user.role !== "ADMIN") {
      await tx.user.update({ where: { id: seller.userId }, data: { role: "SELLER" } });
    }

    await writeAuditLog(
      {
        actor: { id: adminId, role: "ADMIN" },
        action: AUDIT_ACTIONS.sellerApproved,
        entityType: "SellerProfile",
        entityId: seller.id,
        summary: `Approved seller application: ${seller.storeName}`,
        metadata: {
          sellerId: seller.id,
          userId: seller.userId,
          storeName: seller.storeName,
          newSellerCommissionWindowEndsAt: new Date(
            now.getTime() + MARKETPLACE_RULES.commission.newSellerWindowDays * 24 * 60 * 60 * 1000,
          ).toISOString(),
        },
      },
      tx,
    );

    return { sellerId: seller.id, status: "APPROVED", userId: seller.userId };
  });
}
