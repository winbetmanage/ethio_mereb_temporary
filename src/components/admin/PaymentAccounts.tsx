"use client";

import { startTransition, useState } from "react";
import {
  IconBuildingBank,
  IconEye,
  IconEyeOff,
  IconLoader2,
  IconPencil,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import {
  deletePaymentAccountAction,
  savePaymentAccountAction,
  setPaymentAccountVisibilityAction,
} from "@/actions/settings.actions";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { PAYMENT_ACCOUNT_TYPES } from "@/config/marketplace";
import { keepValuesOnSubmit, useToastAction } from "@/lib/hooks/useToastAction";
import type { ActionState, PaymentAccountView } from "@/types";

const OTHER = "__other__";

/** The accounts buyers send money to: add, change, hide or delete. */
export function PaymentAccounts({ accounts }: { accounts: PaymentAccountView[] }) {
  const [editing, setEditing] = useState<PaymentAccountView | "new" | null>(null);

  return (
    <div className="space-y-4">
      {accounts.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-ink-muted">
          No accounts yet. Buyers can&apos;t pay until you add one.
        </p>
      ) : (
        <ul className="space-y-3">
          {accounts.map((account) => (
            <AccountRow key={account.id} account={account} onEdit={() => setEditing(account)} />
          ))}
        </ul>
      )}
      <Button size="lg" onClick={() => setEditing("new")}>
        <IconPlus className="size-4" aria-hidden="true" />
        Add account
      </Button>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Add account" : "Change account"}
        description="Check the number carefully. Buyers send real money to it."
      >
        {editing ? (
          <AccountForm account={editing === "new" ? null : editing} onDone={() => setEditing(null)} />
        ) : null}
      </Modal>
    </div>
  );
}

function AccountRow({ account, onEdit }: { account: PaymentAccountView; onEdit: () => void }) {
  const [, toggle, toggling] = useToastAction(setPaymentAccountVisibilityAction);
  const [, remove, removing] = useToastAction(deletePaymentAccountAction);
  const [confirming, setConfirming] = useState(false);

  const send = (action: (formData: FormData) => void, values: Record<string, string>) => {
    const formData = new FormData();
    for (const [name, value] of Object.entries({ id: account.id, ...values })) formData.set(name, value);
    startTransition(() => action(formData));
  };

  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-line p-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
          <IconBuildingBank className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-base font-bold text-ink">
            {account.provider}
            <Badge tone={account.isVisible ? "success" : "neutral"}>{account.isVisible ? "Visible" : "Hidden"}</Badge>
          </p>
          <p className="break-all text-sm font-semibold tabular-nums text-ink">{account.accountNumber}</p>
          <p className="break-words text-sm text-ink-muted">{account.accountName}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          onClick={() => send(toggle, { visible: String(!account.isVisible) })}
          disabled={toggling || removing}
        >
          {toggling ? (
            <IconLoader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : account.isVisible ? (
            <IconEyeOff className="size-4" aria-hidden="true" />
          ) : (
            <IconEye className="size-4" aria-hidden="true" />
          )}
          {account.isVisible ? "Hide" : "Show"}
        </Button>
        <Button variant="outline" onClick={onEdit} disabled={toggling || removing}>
          <IconPencil className="size-4" aria-hidden="true" />
          Edit
        </Button>
        <Button
          variant="outline"
          onClick={() => setConfirming(true)}
          disabled={toggling || removing}
          aria-label={`Delete ${account.provider} ${account.accountNumber}`}
        >
          <IconTrash className="size-4 text-danger" aria-hidden="true" />
        </Button>
      </div>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          send(remove, {});
        }}
        title="Delete this account?"
        description={`${account.provider} ${account.accountNumber} will be removed.`}
        note="Payments already sent to it keep their details. To stop using it for a while, hide it instead."
        confirmLabel="Delete"
        variant="danger"
      />
    </li>
  );
}

function AccountForm({ account, onDone }: { account: PaymentAccountView | null; onDone: () => void }) {
  const isListed = (PAYMENT_ACCOUNT_TYPES as readonly string[]).includes(account?.provider ?? "");
  const [type, setType] = useState(account ? (isListed ? account.provider : OTHER) : "");
  const [state, formAction, pending] = useToastAction(async (prev: ActionState, formData: FormData) => {
    const result = await savePaymentAccountAction(prev, formData);
    if (result?.ok) onDone();
    return result;
  });
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const errorFor = (name: string) =>
    errors[name]?.[0] ? (
      <p className="em-field-error" role="alert">
        {errors[name][0]}
      </p>
    ) : null;

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4">
      {account ? <input type="hidden" name="id" value={account.id} /> : null}
      <div>
        <label htmlFor="account-type" className="em-label">
          Account type
        </label>
        <select
          id="account-type"
          name={type === OTHER ? undefined : "provider"}
          required
          value={type}
          onChange={(event) => setType(event.target.value)}
          className="em-select"
        >
          <option value="" disabled>
            Choose one
          </option>
          {PAYMENT_ACCOUNT_TYPES.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
          <option value={OTHER}>Other</option>
        </select>
        {type === OTHER ? (
          <input
            name="provider"
            aria-label="Name of the bank or wallet"
            placeholder="Name of the bank or wallet"
            required
            minLength={2}
            maxLength={60}
            defaultValue={account && !isListed ? account.provider : ""}
            className="em-input mt-2"
          />
        ) : null}
        {errorFor("provider")}
      </div>
      <div>
        <label htmlFor="account-number" className="em-label">
          Account or phone number
        </label>
        <input
          id="account-number"
          name="accountNumber"
          inputMode="tel"
          autoComplete="off"
          required
          maxLength={64}
          defaultValue={account?.accountNumber}
          className="em-input tabular-nums"
          aria-invalid={Boolean(errors.accountNumber)}
        />
        {errorFor("accountNumber")}
      </div>
      <div>
        <label htmlFor="account-name" className="em-label">
          Name on the account
        </label>
        <input
          id="account-name"
          name="accountName"
          autoComplete="off"
          required
          maxLength={160}
          defaultValue={account?.accountName}
          className="em-input"
          aria-invalid={Boolean(errors.accountName)}
        />
        {errorFor("accountName")}
      </div>
      <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold text-ink">
        <input
          type="checkbox"
          name="isVisible"
          defaultChecked={account?.isVisible ?? true}
          className="size-5 rounded border-line text-brand focus:ring-brand/40"
        />
        Show this account to buyers
      </label>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" size="lg" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? <IconLoader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          Save
        </Button>
      </div>
    </form>
  );
}
