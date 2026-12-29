"use client";

import { useState } from "react";
import { IconBuildingBank, IconLoader2, IconPencil } from "@tabler/icons-react";
import { savePayoutAccountAction } from "@/actions/seller-order.actions";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { keepValuesOnSubmit, useToastAction } from "@/lib/hooks/useToastAction";
import type { ActionState } from "@/types";

export interface PayoutAccount {
  type: string;
  name: string;
  number: string;
}

/** The seller's own account. The types in the list are chosen by the admin. */
export function PayoutAccountForm({ account, types }: { account: PayoutAccount | null; types: string[] }) {
  const [editing, setEditing] = useState(account === null);
  const [state, formAction, pending] = useToastAction(async (prev: ActionState, formData: FormData) => {
    const result = await savePayoutAccountAction(prev, formData);
    if (result?.ok) setEditing(false);
    return result;
  });
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const errorFor = (name: string) =>
    errors[name]?.[0] ? (
      <p className="em-field-error" role="alert">
        {errors[name][0]}
      </p>
    ) : null;
  const allowed = account !== null && types.includes(account.type);

  return (
    <section id="account" className="em-card scroll-mt-24 p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
        <IconBuildingBank className="size-5 text-brand" aria-hidden="true" />
        Your account
      </h2>
      <p className="mt-1 text-sm leading-6 text-ink-muted">We send your earnings here.</p>

      {account && !editing ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-2xl border border-line p-4">
            <p className="flex flex-wrap items-center gap-2 text-base font-bold text-ink">
              {account.type}
              {allowed ? null : <Badge tone="danger">Not available any more</Badge>}
            </p>
            <p className="mt-1 break-all text-base font-semibold tabular-nums text-ink">{account.number}</p>
            <p className="break-words text-sm text-ink-muted">{account.name}</p>
          </div>
          {allowed ? null : (
            <p className="text-sm leading-6 text-danger">
              We can&apos;t pay to {account.type} any more. Choose another account to withdraw money.
            </p>
          )}
          <Button variant="outline" onClick={() => setEditing(true)}>
            <IconPencil className="size-4" aria-hidden="true" />
            Change account
          </Button>
        </div>
      ) : types.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-ink-muted">
          No account types are available yet. Please check again later.
        </p>
      ) : (
        <form onSubmit={keepValuesOnSubmit(formAction)} className="mt-4 space-y-4">
          <div>
            <label htmlFor="payout-type" className="em-label">
              Account type
            </label>
            <select
              id="payout-type"
              name="provider"
              required
              defaultValue={allowed ? account.type : ""}
              className="em-select"
              aria-invalid={Boolean(errors.provider)}
            >
              <option value="" disabled>
                Choose one
              </option>
              {types.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
            {errorFor("provider")}
          </div>
          <div>
            <label htmlFor="payout-number" className="em-label">
              Account or phone number
            </label>
            <input
              id="payout-number"
              name="accountNumber"
              inputMode="tel"
              autoComplete="off"
              required
              maxLength={64}
              defaultValue={account?.number}
              className="em-input tabular-nums"
              aria-invalid={Boolean(errors.accountNumber)}
            />
            {errorFor("accountNumber")}
          </div>
          <div>
            <label htmlFor="payout-name" className="em-label">
              Name on the account
            </label>
            <input
              id="payout-name"
              name="accountName"
              autoComplete="off"
              required
              maxLength={160}
              defaultValue={account?.name}
              className="em-input"
              aria-invalid={Boolean(errors.accountName)}
            />
            {errorFor("accountName")}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? <IconLoader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              Save account
            </Button>
            {account ? (
              <Button type="button" variant="outline" size="lg" onClick={() => setEditing(false)} disabled={pending}>
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      )}
    </section>
  );
}
