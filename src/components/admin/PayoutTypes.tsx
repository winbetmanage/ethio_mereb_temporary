"use client";

import { startTransition, useState } from "react";
import { IconLoader2, IconPlus, IconX } from "@tabler/icons-react";
import { changePayoutTypeAction } from "@/actions/settings.actions";
import { Button } from "@/components/ui/Button";
import { PAYMENT_ACCOUNT_TYPES } from "@/config/marketplace";
import { useToastAction } from "@/lib/hooks/useToastAction";

const OTHER = "__other__";

/** The account types sellers can choose for their own payouts. */
export function PayoutTypes({ types }: { types: string[] }) {
  const [state, change, pending] = useToastAction(async (prev, formData) => {
    const result = await changePayoutTypeAction(prev, formData);
    if (result?.ok) {
      setChoice("");
      setOther("");
    }
    return result;
  });
  const [choice, setChoice] = useState("");
  const [other, setOther] = useState("");
  const error = state && !state.ok ? state.fieldErrors?.name?.[0] : undefined;
  const name = choice === OTHER ? other.trim() : choice;

  const send = (kind: "add" | "remove", type: string) => {
    const formData = new FormData();
    formData.set("change", kind);
    formData.set("name", type);
    startTransition(() => change(formData));
  };

  return (
    <div className="space-y-5">
      {types.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-ink-muted">
          The list is empty. Sellers can&apos;t add an account until you add a type.
        </p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {types.map((type) => (
            <li
              key={type}
              className="flex items-center gap-1 rounded-full border border-line bg-white py-1 pl-4 pr-1 text-[15px] font-semibold text-ink"
            >
              {type}
              <button
                type="button"
                onClick={() => send("remove", type)}
                disabled={pending}
                aria-label={`Remove ${type}`}
                className="focus-ring flex size-9 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-50"
              >
                <IconX className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (name) send("add", name);
        }}
      >
        <label htmlFor="payout-type-name" className="em-label">
          Add a type
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            id="payout-type-name"
            required
            value={choice}
            onChange={(event) => setChoice(event.target.value)}
            className="em-select sm:max-w-xs"
          >
            <option value="" disabled>
              Choose one
            </option>
            {PAYMENT_ACCOUNT_TYPES.filter((type) => !types.includes(type)).map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
            <option value={OTHER}>Other</option>
          </select>
          {choice === OTHER ? (
            <input
              aria-label="Name of the bank or wallet"
              placeholder="Name of the bank or wallet"
              required
              minLength={2}
              maxLength={60}
              value={other}
              onChange={(event) => setOther(event.target.value)}
              className="em-input sm:max-w-xs"
            />
          ) : null}
          <Button type="submit" size="lg" disabled={pending || !name}>
            {pending ? (
              <IconLoader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <IconPlus className="size-4" aria-hidden="true" />
            )}
            Add
          </Button>
        </div>
        {error ? (
          <p className="em-field-error" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </div>
  );
}
