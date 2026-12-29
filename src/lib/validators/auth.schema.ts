import { z } from "zod";
import { SUPPORTED_LOCALES } from "@/config/feature-flags";

/** Ethiopian mobile numbers: 09XXXXXXXX / 07XXXXXXXX or +2519XXXXXXXX / +2517XXXXXXXX. */
export const ETHIOPIAN_PHONE_REGEX = /^(\+251|0)[79]\d{8}$/;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Email is required.")
  .max(191, "Email is too long.")
  .email("Enter a valid email address.");

export const phoneSchema = z
  .string()
  .trim()
  .regex(ETHIOPIAN_PHONE_REGEX, "Enter a valid Ethiopian phone number, e.g. 0912345678 or +251912345678.");

export const optionalPhoneSchema = z
  .union([z.literal(""), phoneSchema])
  .optional()
  .transform((value) => (value ? value : undefined));

/** Password policy (kept in sync with the hint shown on the register form). */
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password must be 72 characters or fewer.")
  .refine((value) => /[A-Za-z]/.test(value) && /\d/.test(value), {
    message: "Password must include at least one letter and one number.",
  });

const storeNameSchema = z.string().trim().min(3, "Store name must be at least 3 characters.").max(60);

export const registerSchema = z
  .object({
    accountType: z.enum(["BUYER", "SELLER"]).catch("BUYER"),
    storeName: z.string().trim().max(60, "Keep the store name under 60 characters.").optional().default(""),
    name: z.string().trim().min(2, "Enter your full name.").max(100),
    email: emailSchema,
    phone: optionalPhoneSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm your password."),
    acceptTerms: z.literal(true, {
      errorMap: () => ({ message: "Please accept the Terms of Service and Privacy Policy." }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  })
  .superRefine((data, ctx) => {
    if (data.accountType !== "SELLER") return;
    const storeName = storeNameSchema.safeParse(data.storeName);
    if (!storeName.success) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["storeName"], message: storeName.error.issues[0]!.message });
    }
    if (!data.phone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["phone"],
        message: "Sellers need a phone number so we can reach you about your store.",
      });
    }
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
  next: z.string().optional(),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, "Enter the new password again."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "The new passwords do not match.",
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ["newPassword"],
    message: "Choose a password different from your current one.",
  });

export const becomeSellerSchema = z
  .object({
    storeName: storeNameSchema,
    tagline: z.string().trim().max(140).optional().default(""),
    bio: z
      .string()
      .trim()
      .min(40, "Tell buyers about your work in at least 40 characters.")
      .max(2000, "Keep your bio under 2000 characters."),
    region: z.string().trim().min(2, "Select your region.").max(80),
    city: z.string().trim().min(2, "Enter your city or town.").max(80),
    phone: phoneSchema,
    acceptSellerTerms: z.literal(true, {
      errorMap: () => ({ message: "Please accept the Seller Terms to apply." }),
    }),
  });

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(100),
  phone: optionalPhoneSchema,
  locale: z.enum(SUPPORTED_LOCALES as [string, ...string[]]).optional(),
});

export type RegisterInput = z.output<typeof registerSchema>;
export type LoginInput = z.output<typeof loginSchema>;
export type BecomeSellerInput = z.output<typeof becomeSellerSchema>;
export type UpdateProfileInput = z.output<typeof updateProfileSchema>;
