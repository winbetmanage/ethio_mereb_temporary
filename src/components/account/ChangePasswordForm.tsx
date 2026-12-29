"use client";

import { useEffect, useRef, useState } from "react";
import { IconAlertCircle, IconEye, IconEyeOff, IconLoader2 } from "@tabler/icons-react";
import { changePasswordAction } from "@/actions/auth.actions";
import { Button } from "@/components/ui/Button";
import { useToastAction } from "@/lib/hooks/useToastAction";

const FIELDS = [
  { name: "currentPassword", label: "Current password", autoComplete: "current-password", hint: null },
  {
    name: "newPassword",
    label: "New password",
    autoComplete: "new-password",
    hint: "At least 8 characters, with a letter and a number.",
  },
  { name: "confirmPassword", label: "New password again", autoComplete: "new-password", hint: null },
] as const;

/** Current + new password form, shared by every role. */
export function ChangePasswordForm({ email }: { email: string }) {
  const [state, formAction, pending] = useToastAction(changePasswordAction);
  const [visible, setVisible] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  return (
    <form ref={formRef} action={formAction} className="space-y-5" noValidate>
      {/* Lets password managers update the right login. */}
      <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />

      {state && !state.ok && state.message ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-3 text-sm text-danger"
        >
          <IconAlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      ) : null}

      {FIELDS.map((field) => {
        const error = errors[field.name]?.[0];
        const noteId = `${field.name}-note`;
        return (
          <div key={field.name}>
            <label htmlFor={field.name} className="em-label">
              {field.label}
            </label>
            <input
              id={field.name}
              name={field.name}
              type={visible ? "text" : "password"}
              autoComplete={field.autoComplete}
              required
              className="em-input"
              aria-invalid={Boolean(error)}
              aria-describedby={error || field.hint ? noteId : undefined}
            />
            {error ? (
              <p id={noteId} className="em-field-error">
                {error}
              </p>
            ) : field.hint ? (
              <p id={noteId} className="em-field-hint">
                {field.hint}
              </p>
            ) : null}
          </div>
        );
      })}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="ghost" onClick={() => setVisible((value) => !value)} className="-ml-3 px-3">
          {visible ? <IconEyeOff className="size-4" aria-hidden="true" /> : <IconEye className="size-4" aria-hidden="true" />}
          {visible ? "Hide passwords" : "Show passwords"}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <IconLoader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {pending ? "Changing…" : "Change password"}
        </Button>
      </div>
    </form>
  );
}
