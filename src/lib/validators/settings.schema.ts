import { z } from "zod";
import { SETTINGS_LIMITS } from "@/config/marketplace";

const { minHoldHours, maxHoldHours, maxCommissionPercent } = SETTINGS_LIMITS;

const HOURS_MESSAGE = `Enter whole hours from ${minHoldHours} to ${maxHoldHours}.`;
const requiredText = (value: unknown) => (typeof value === "string" && value.trim() === "" ? undefined : value);

export const escrowSettingsSchema = z.object({
  holdHours: z.preprocess(
    requiredText,
    z.coerce
      .number({ invalid_type_error: HOURS_MESSAGE })
      .int(HOURS_MESSAGE)
      .min(minHoldHours, HOURS_MESSAGE)
      .max(maxHoldHours, HOURS_MESSAGE),
  ),
});

const PERCENT_MESSAGE = `Enter a percent from 0 to ${maxCommissionPercent}, with at most 2 decimals.`;
const percent = z.preprocess(
  requiredText,
  z.coerce
    .number({ invalid_type_error: PERCENT_MESSAGE })
    .min(0, PERCENT_MESSAGE)
    .max(maxCommissionPercent, PERCENT_MESSAGE)
    .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, PERCENT_MESSAGE),
);

export const commissionSettingsSchema = z
  .object({ standardPercent: percent, newSellerPercent: percent })
  .refine((data) => data.newSellerPercent <= data.standardPercent, {
    path: ["newSellerPercent"],
    message: "The new seller commission can't be higher than the normal one.",
  });

const accountType = z.string().trim().min(2, "Choose the account type.").max(60, "This name is too long.");

const accountFields = {
  provider: accountType,
  accountName: z.string().trim().min(2, "Enter the name on the account.").max(160, "This name is too long."),
  accountNumber: z
    .string()
    .trim()
    .min(5, "Enter the full account or phone number.")
    .max(64, "This number is too long.")
    .regex(/^\+?[0-9][0-9 -]*$/, "Use only numbers, spaces and -."),
};

export const paymentAccountSchema = z.object({
  id: z.string().trim().min(8).max(40).optional(),
  ...accountFields,
  isVisible: z.boolean(),
});

/** Where a seller is paid. */
export const payoutAccountSchema = z.object(accountFields);

export const payoutTypeSchema = z.object({ change: z.enum(["add", "remove"]), name: accountType });

export type PaymentAccountInput = z.output<typeof paymentAccountSchema>;
export type PayoutAccountInput = z.output<typeof payoutAccountSchema>;
