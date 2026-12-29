"use client";

import { useState } from "react";
import Link from "next/link";
import {
  IconAlertCircle,
  IconBuildingStore,
  IconClock,
  IconEye,
  IconEyeOff,
  IconLoader2,
  IconShoppingBag,
  IconUserPlus,
} from "@tabler/icons-react";
import { registerAction } from "@/actions/auth.actions";
import { Button } from "@/components/ui/Button";
import { keepValuesOnSubmit, useToastAction } from "@/lib/hooks/useToastAction";

export interface RegisterFormProps {
  next?: string;
  defaultType?: AccountType;
}

type AccountType = "BUYER" | "SELLER";

const ACCOUNT_TYPES = [
  { value: "BUYER", label: "Buyer", hint: "I want to buy", icon: IconShoppingBag },
  { value: "SELLER", label: "Seller", hint: "I want to sell", icon: IconBuildingStore },
] as const;

/** Account registration for buyers and sellers. */
export function RegisterForm({ next, defaultType = "BUYER" }: RegisterFormProps) {
  const [accountType, setAccountType] = useState<AccountType>(defaultType);
  const isSeller = accountType === "SELLER";
  const [state, formAction, pending] = useToastAction(registerAction);
  const [showPassword, setShowPassword] = useState(false);

  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4" noValidate>
      {next ? <input type="hidden" name="next" value={next} /> : null}

      <fieldset>
        <legend className="em-label">I am a</legend>
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-surface-muted p-1.5">
          {ACCOUNT_TYPES.map((type) => (
            <label
              key={type.value}
              className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-ink-muted transition-colors hover:text-ink has-[:checked]:bg-forest has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand has-[:focus-visible]:ring-offset-2 sm:px-4"
            >
              <input
                type="radio"
                name="accountType"
                value={type.value}
                checked={accountType === type.value}
                onChange={() => setAccountType(type.value)}
                className="sr-only"
              />
              <type.icon className="size-5 shrink-0" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-base font-bold leading-tight">{type.label}</span>
                <span className="block text-[13px] leading-tight">{type.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {state && !state.ok && state.message ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-3 text-sm text-danger"
        >
          <IconAlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      ) : null}

      {isSeller ? (
        <>
          <p className="flex items-start gap-2.5 rounded-xl bg-gold-soft px-3.5 py-3 text-sm leading-6 text-ink">
            <IconClock className="mt-1 size-4 shrink-0" aria-hidden="true" />
            You can open your dashboard straight away. Adding products opens once an admin approves your store.
          </p>
          <div>
            <label htmlFor="register-store" className="em-label">
              Store name
            </label>
            <input
              id="register-store"
              name="storeName"
              type="text"
              autoComplete="organization"
              required
              maxLength={60}
              placeholder="e.g. Abyssinia Design Studio"
              className="em-input"
              aria-invalid={Boolean(errors.storeName)}
            />
            {errors.storeName?.[0] ? (
              <p className="em-field-error" role="alert">
                {errors.storeName[0]}
              </p>
            ) : (
              <p className="em-field-hint">Buyers see this name. It can&apos;t be changed after approval.</p>
            )}
          </div>
        </>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="register-name" className="em-label">
            Full name
          </label>
          <input
            id="register-name"
            name="name"
            type="text"
            autoComplete="name"
            required
            maxLength={100}
            placeholder="e.g. Hana Bekele"
            className="em-input"
            aria-invalid={Boolean(errors.name)}
          />
          {errors.name?.[0] ? (
            <p className="em-field-error" role="alert">
              {errors.name[0]}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="register-phone" className="em-label">
            Phone{isSeller ? null : <span className="font-normal text-ink-faint"> (optional)</span>}
          </label>
          <input
            id="register-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="0912345678"
            className="em-input"
            aria-invalid={Boolean(errors.phone)}
          />
          {errors.phone?.[0] ? (
            <p className="em-field-error" role="alert">
              {errors.phone[0]}
            </p>
          ) : (
            <p className="em-field-hint">Ethiopian mobile number, e.g. 0912345678.</p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="register-email" className="em-label">
          Email address
        </label>
        <input
          id="register-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
          className="em-input"
          aria-invalid={Boolean(errors.email)}
        />
        {errors.email?.[0] ? (
          <p className="em-field-error" role="alert">
            {errors.email[0]}
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="register-password" className="em-label">
            Password
          </label>
          <div className="relative">
            <input
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="At least 8 characters"
              className="em-input pr-11"
              aria-invalid={Boolean(errors.password)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="focus-ring absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-ink-faint transition hover:text-ink"
            >
              {showPassword ? <IconEyeOff className="size-4" aria-hidden="true" /> : <IconEye className="size-4" aria-hidden="true" />}
            </button>
          </div>
          {errors.password?.[0] ? (
            <p className="em-field-error" role="alert">
              {errors.password[0]}
            </p>
          ) : (
            <p className="em-field-hint">Use at least 8 characters with a letter and a number.</p>
          )}
        </div>

        <div>
          <label htmlFor="register-confirm" className="em-label">
            Confirm password
          </label>
          <input
            id="register-confirm"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            placeholder="Repeat your password"
            className="em-input"
            aria-invalid={Boolean(errors.confirmPassword)}
          />
          {errors.confirmPassword?.[0] ? (
            <p className="em-field-error" role="alert">
              {errors.confirmPassword[0]}
            </p>
          ) : null}
        </div>
      </div>

      <div>
        <label htmlFor="register-terms" className="flex items-start gap-2.5 text-sm text-ink-muted">
          <input
            id="register-terms"
            name="acceptTerms"
            type="checkbox"
            value="on"
            className="mt-0.5 size-4 rounded border-line text-brand focus:ring-brand/40"
            aria-invalid={Boolean(errors.acceptTerms)}
          />
          <span>
            I agree to the{" "}
            <Link href="/legal/terms" className="em-link" target="_blank">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/legal/privacy" className="em-link" target="_blank">
              Privacy Policy
            </Link>
            {isSeller ? (
              <>
                {" "}
                and the{" "}
                <Link href="/legal/seller-terms" className="em-link" target="_blank">
                  Seller Terms
                </Link>
              </>
            ) : null}
            .
          </span>
        </label>
        {errors.acceptTerms?.[0] ? (
          <p className="em-field-error" role="alert">
            {errors.acceptTerms[0]}
          </p>
        ) : null}
      </div>

      <Button type="submit" size="lg" fullWidth disabled={pending}>
        {pending ? (
          <IconLoader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <IconUserPlus className="size-4" aria-hidden="true" />
        )}
        {pending ? "Creating your account…" : isSeller ? "Create seller account" : "Create buyer account"}
      </Button>

      <p className="text-center text-sm text-ink-muted">
        Already have an account?{" "}
        <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="em-link">
          Log in
        </Link>
      </p>
    </form>
  );
}

export default RegisterForm;
