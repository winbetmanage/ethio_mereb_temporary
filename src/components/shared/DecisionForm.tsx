"use client";

import { startTransition, useRef, useState, type FormEvent } from "react";
import { IconLoader2 } from "@tabler/icons-react";
import { Button, type ButtonVariant } from "@/components/ui/Button";
import { useToastAction } from "@/lib/hooks/useToastAction";
import { cn } from "@/lib/utils/cn";
import type { ActionState } from "@/types";
import { ConfirmDialog } from "./ConfirmDialog";

export interface DecisionOption {
  value: string;
  label: string;
  description?: string;
  /** Button style when this option is selected. */
  tone?: ButtonVariant;
  /** Show + require the notes textarea for this option. */
  requiresNote?: boolean;
  noteLabel?: string;
  notePlaceholder?: string;
  /** Show a reference input (used when marking a payout as paid). */
  reference?: { label: string; placeholder?: string; required?: boolean };
  /** Optional checkbox rendered when this option is selected. */
  checkbox?: { name: string; label: string };
  /** Ask for confirmation in a modal before submitting this option. */
  confirm?: {
    title: string;
    description: string;
    confirmLabel?: string;
    variant?: ButtonVariant;
  };
  /** Extra hidden field values applied only for this option. */
  extraFields?: Record<string, string>;
}

export interface DecisionFormProps {
  action: (prevState: ActionState, formData: FormData) => Promise<ActionState>;
  hiddenFields?: Record<string, string>;
  options: DecisionOption[];
  /** Field name the selected option is submitted under (default "decision"). */
  decisionField?: string;
  notesField?: string;
  referenceField?: string;
  submitLabel?: string;
  className?: string;
  /** Compact stacked layout for narrow cards. */
  compact?: boolean;
}

/**
 * Generic admin / review decision form:
 *   decision chips → optional notes / reference / checkbox → optional confirm modal.
 * The server action validates the `decisionField` value and returns an ActionState.
 */
export function DecisionForm({
  action,
  hiddenFields,
  options,
  decisionField = "decision",
  notesField = "notes",
  referenceField = "reference",
  submitLabel = "Submit",
  className,
  compact = false,
}: DecisionFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const confirmedRef = useRef(false);
  const [state, formAction, pending] = useToastAction(action);
  const [selectedValue, setSelectedValue] = useState(options[0]?.value ?? "");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const selected = options.find((option) => option.value === selectedValue) ?? options[0];

  if (!selected) return null;

  const noteError = state?.fieldErrors?.[notesField]?.[0];
  const referenceError = state?.fieldErrors?.[referenceField]?.[0];
  const decisionError = state?.fieldErrors?.[decisionField]?.[0];
  const genericError = state && !state.ok ? state.message : null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = formRef.current;
    if (!form) return;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    if (selected.confirm && !confirmedRef.current) {
      setConfirmOpen(true);
      return;
    }
    confirmedRef.current = false;
    const formData = new FormData(form);
    startTransition(() => formAction(formData));
  };

  const handleConfirm = () => {
    confirmedRef.current = true;
    setConfirmOpen(false);
    formRef.current?.requestSubmit();
  };

  return (
    <>
      <form ref={formRef} onSubmit={handleSubmit} className={cn("space-y-3", className)} noValidate={false}>
        <input type="hidden" name={decisionField} value={selected.value} />
        {hiddenFields
          ? Object.entries(hiddenFields).map(([key, value]) => (
              <input key={key} type="hidden" name={key} value={value} />
            ))
          : null}
        {selected.extraFields
          ? Object.entries(selected.extraFields).map(([key, value]) => (
              <input key={key} type="hidden" name={key} value={value} />
            ))
          : null}

        {options.length > 1 ? (
          <div
            role="radiogroup"
            aria-label="Choose a decision"
            className={cn("flex flex-wrap gap-2", compact && "gap-1.5")}
          >
            {options.map((option) => {
              const active = option.value === selected.value;
              const tone: ButtonVariant = active ? (option.tone ?? "primary") : "outline";
              return (
                <Button
                  key={option.value}
                  type="button"
                  size="sm"
                  variant={tone}
                  aria-pressed={active}
                  disabled={pending}
                  onClick={() => setSelectedValue(option.value)}
                  title={option.description}
                >
                  {option.label}
                </Button>
              );
            })}
          </div>
        ) : null}

        {selected.description ? (
          <p className="text-xs leading-5 text-ink-muted">{selected.description}</p>
        ) : null}

        {selected.reference ? (
          <div>
            <label htmlFor={`${decisionField}-reference`} className="em-label">
              {selected.reference.label}
              {selected.reference.required ? <span className="ml-0.5 text-danger">*</span> : null}
            </label>
            <input
              key={`ref-${selected.value}`}
              id={`${decisionField}-reference`}
              name={referenceField}
              type="text"
              required={selected.reference.required}
              placeholder={selected.reference.placeholder}
              className="em-input"
              autoComplete="off"
            />
            {referenceError ? (
              <p className="em-field-error" role="alert">
                {referenceError}
              </p>
            ) : null}
          </div>
        ) : null}

        {selected.requiresNote ? (
          <div>
            <label htmlFor={`${decisionField}-notes`} className="em-label">
              {selected.noteLabel ?? "Notes"}
              <span className="ml-0.5 text-danger">*</span>
            </label>
            <textarea
              key={`notes-${selected.value}`}
              id={`${decisionField}-notes`}
              name={notesField}
              rows={compact ? 2 : 3}
              required
              minLength={5}
              maxLength={2000}
              placeholder={selected.notePlaceholder}
              className="em-textarea"
            />
            {noteError ? (
              <p className="em-field-error" role="alert">
                {noteError}
              </p>
            ) : null}
          </div>
        ) : null}

        {selected.checkbox ? (
          <label className="flex items-start gap-2.5 rounded-xl border border-line bg-surface-muted/60 px-3 py-2.5 text-sm text-ink">
            <input
              type="checkbox"
              name={selected.checkbox.name}
              value="on"
              className="mt-0.5 size-4 rounded border-line text-brand focus:ring-brand/40"
            />
            <span>{selected.checkbox.label}</span>
          </label>
        ) : null}

        {decisionError ? (
          <p className="em-field-error" role="alert">
            {decisionError}
          </p>
        ) : null}
        {genericError && !noteError && !referenceError ? (
          <p className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-xs font-medium text-danger" role="alert">
            {genericError}
          </p>
        ) : null}

        <Button
          type="submit"
          size="sm"
          variant={selected.tone ?? "primary"}
          disabled={pending}
          className={compact ? "w-full" : undefined}
        >
          {pending ? <IconLoader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {selected.confirm?.confirmLabel ?? submitLabel}
        </Button>
      </form>

      {selected.confirm ? (
        <ConfirmDialog
          open={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          onConfirm={handleConfirm}
          title={selected.confirm.title}
          description={selected.confirm.description}
          confirmLabel={selected.confirm.confirmLabel}
          variant={selected.confirm.variant === "danger" ? "danger" : "primary"}
        />
      ) : null}
    </>
  );
}

export default DecisionForm;
