"use client";

import Link from "next/link";
import { IconLoader2, IconShieldCheck, IconWallet } from "@tabler/icons-react";
import { requestPayoutAction } from "@/actions/seller-order.actions";
import { Button } from "@/components/ui/Button";
import { keepValuesOnSubmit, useToastAction } from "@/lib/hooks/useToastAction";
import { formatETB } from "@/lib/utils/money";
import type { SellerBalanceView } from "@/types";

export interface PayoutRequestFormProps {
  balance: SellerBalanceView;
  /** "Telebirr 0912345678", or null when there is no account we can pay to. */
  accountText: string | null;
}

/** Ask for the freed money. The rules shown here are checked again in payout.service.ts. */
export function PayoutRequestForm({ balance, accountText }: PayoutRequestFormProps) {
  const [state, formAction, pending] = useToastAction(requestPayoutAction);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  return (
    <section className="em-card p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
        <IconWallet className="size-5 text-brand" aria-hidden="true" />
        Withdraw money
      </h2>

      {!balance.canRequestPayout ? (
        <div className="mt-3 space-y-2 text-sm leading-6 text-ink-muted">
          <p>{balance.blockReason ?? "You can't withdraw right now."}</p>
          {balance.kycRequired ? (
            <Link href="/seller-dashboard/verification" className="em-link inline-flex items-center gap-1 text-sm">
              <IconShieldCheck className="size-4" aria-hidden="true" />
              Go to identity verification
            </Link>
          ) : null}
        </div>
      ) : !accountText ? (
        <p className="mt-3 text-sm leading-6 text-ink-muted">Save an account above first, then you can withdraw.</p>
      ) : (
        <form onSubmit={keepValuesOnSubmit(formAction)} className="mt-4 space-y-4">
          <div>
            <label htmlFor="payout-amount" className="em-label">
              Amount (ETB)
            </label>
            <input
              id="payout-amount"
              name="amount"
              type="number"
              inputMode="decimal"
              required
              min={Number(balance.minPayout)}
              max={Number(balance.maxRequestable)}
              step="0.01"
              defaultValue={balance.maxRequestable}
              className="em-input tabular-nums"
              aria-invalid={Boolean(errors.amount)}
            />
            {errors.amount?.[0] ? (
              <p className="em-field-error" role="alert">
                {errors.amount[0]}
              </p>
            ) : (
              <p className="em-field-hint">
                From {formatETB(balance.minPayout)} to {formatETB(balance.maxRequestable)}.
              </p>
            )}
          </div>
          <div>
            <label htmlFor="payout-note" className="em-label">
              Note <span className="font-normal text-ink-muted">(optional)</span>
            </label>
            <textarea id="payout-note" name="note" rows={2} maxLength={400} className="em-textarea" />
          </div>
          <p className="break-words text-sm leading-6 text-ink-muted">
            We send it to <span className="font-semibold text-ink">{accountText}</span>. Payouts are made once a week.
          </p>
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? <IconLoader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            Ask for payout
          </Button>
        </form>
      )}
    </section>
  );
}
