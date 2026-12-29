"use client";

import { useState } from "react";
import Link from "next/link";
import { IconAlertCircle, IconEye, IconEyeOff, IconLoader2, IconLogin2 } from "@tabler/icons-react";
import { loginAction } from "@/actions/auth.actions";
import { Button } from "@/components/ui/Button";
import { keepValuesOnSubmit, useToastAction } from "@/lib/hooks/useToastAction";

export interface LoginFormProps {
  next?: string;
}

/** Email + password sign-in form. Server action redirects to `next` or the role home. */
export function LoginForm({ next }: LoginFormProps) {
  const [state, formAction, pending] = useToastAction(loginAction);
  const [showPassword, setShowPassword] = useState(false);

  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4" noValidate>
      {next ? <input type="hidden" name="next" value={next} /> : null}

      {state && !state.ok && state.message ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-3 text-sm text-danger"
        >
          <IconAlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      ) : null}

      <div>
        <label htmlFor="login-email" className="em-label">
          Email address
        </label>
        <input
          id="login-email"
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

      <div>
        <div className="flex items-center justify-between">
          <label htmlFor="login-password" className="em-label">
            Password
          </label>
          <Link
            href="/help#account"
            className="mb-1.5 rounded text-xs font-medium text-brand-dark hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            placeholder="Enter your password"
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
        ) : null}
      </div>

      <Button type="submit" size="lg" fullWidth disabled={pending}>
        {pending ? (
          <IconLoader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <IconLogin2 className="size-4" aria-hidden="true" />
        )}
        {pending ? "Signing in…" : "Log in"}
      </Button>

      <p className="text-center text-sm text-ink-muted">
        New to Ethiomereb?{" "}
        <Link
          href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"}
          className="em-link"
        >
          Create an account
        </Link>
      </p>
    </form>
  );
}

export default LoginForm;
