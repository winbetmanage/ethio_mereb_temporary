"use client";

import { IconCheck, IconDeviceFloppy, IconLoader2, IconUser } from "@tabler/icons-react";
import { updateProfileAction } from "@/actions/auth.actions";
import { Button } from "@/components/ui/Button";
import { LOCALES } from "@/config/feature-flags";
import { useToastAction } from "@/lib/hooks/useToastAction";

export interface ProfileFormProps {
  defaults: {
    name: string;
    phone: string | null;
    locale: string;
  };
}

/** Buyer profile editor: display name, phone and preferred language. */
export function ProfileForm({ defaults }: ProfileFormProps) {
  const [state, formAction, pending] = useToastAction(updateProfileAction);

  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state && !state.ok && state.message ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-3 text-sm text-danger"
        >
          <span>{state.message}</span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="profile-name" className="em-label">
            Full name <span className="text-danger">*</span>
          </label>
          <div className="relative">
            <IconUser
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
              aria-hidden="true"
            />
            <input
              id="profile-name"
              name="name"
              type="text"
              required
              minLength={2}
              maxLength={100}
              autoComplete="name"
              defaultValue={defaults.name}
              className="em-input pl-10"
              aria-invalid={Boolean(errors.name)}
            />
          </div>
          {errors.name?.[0] ? (
            <p className="em-field-error" role="alert">
              {errors.name[0]}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="profile-phone" className="em-label">
            Phone <span className="font-normal text-ink-faint">(optional)</span>
          </label>
          <input
            id="profile-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            defaultValue={defaults.phone ?? ""}
            placeholder="0912345678"
            className="em-input"
            aria-invalid={Boolean(errors.phone)}
          />
          {errors.phone?.[0] ? (
            <p className="em-field-error" role="alert">
              {errors.phone[0]}
            </p>
          ) : (
            <p className="em-field-hint">Ethiopian mobile number. Used to help match your payments.</p>
          )}
        </div>

        <div>
          <label htmlFor="profile-locale" className="em-label">
            Preferred language
          </label>
          <select
            id="profile-locale"
            name="locale"
            defaultValue={defaults.locale}
            className="em-select"
            aria-invalid={Boolean(errors.locale)}
          >
            {LOCALES.map((locale) => (
              <option key={locale.code} value={locale.code}>
                {locale.label}
                {locale.nativeLabel !== locale.label ? ` — ${locale.nativeLabel}` : ""}
              </option>
            ))}
          </select>
          {errors.locale?.[0] ? (
            <p className="em-field-error" role="alert">
              {errors.locale[0]}
            </p>
          ) : (
            <p className="em-field-hint">
              Saved to your account. Additional interface languages are coming soon.
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
        {state?.ok ? (
          <p className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-dark sm:mr-auto">
            <IconCheck className="size-4" aria-hidden="true" />
            {state.message ?? "Saved."}
          </p>
        ) : null}
        <Button type="submit" disabled={pending}>
          {pending ? (
            <IconLoader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <IconDeviceFloppy className="size-4" aria-hidden="true" />
          )}
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

export default ProfileForm;
