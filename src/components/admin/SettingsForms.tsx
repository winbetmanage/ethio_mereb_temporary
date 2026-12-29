"use client";

import { useState } from "react";
import { IconLoader2 } from "@tabler/icons-react";
import { saveCommissionAction, saveEscrowSettingsAction } from "@/actions/settings.actions";
import { Button } from "@/components/ui/Button";
import { SETTINGS_LIMITS } from "@/config/marketplace";
import { keepValuesOnSubmit, useToastAction } from "@/lib/hooks/useToastAction";
import { formatDuration } from "@/lib/utils/duration";
import { formatETB } from "@/lib/utils/money";
import { calculateCommission } from "@/lib/utils/pricing";

const EXAMPLE_PRICE = 1000;

function SaveButton({ pending }: { pending: boolean }) {
  return (
    <Button type="submit" size="lg" disabled={pending}>
      {pending ? <IconLoader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
      Save
    </Button>
  );
}

export function EscrowTimeForm({ holdHours }: { holdHours: number }) {
  const [state, formAction, pending] = useToastAction(saveEscrowSettingsAction);
  const [hours, setHours] = useState(String(holdHours));
  const error = state && !state.ok ? state.fieldErrors?.holdHours?.[0] : undefined;
  const value = Number(hours);
  const readable = Number.isInteger(value) && value >= 48 && value % 24 === 0 ? formatDuration(value) : null;

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4">
      <div>
        <label htmlFor="hold-hours" className="em-label">
          Hours to hold the money
        </label>
        <div className="flex items-center gap-3">
          <input
            id="hold-hours"
            name="holdHours"
            type="number"
            inputMode="numeric"
            min={SETTINGS_LIMITS.minHoldHours}
            max={SETTINGS_LIMITS.maxHoldHours}
            step={1}
            required
            value={hours}
            onChange={(event) => setHours(event.target.value)}
            className="em-input w-36 tabular-nums"
            aria-invalid={Boolean(error)}
            aria-describedby="hold-hours-hint"
          />
          <span className="text-sm font-medium text-ink-muted">hours{readable ? ` = ${readable}` : ""}</span>
        </div>
        {error ? (
          <p className="em-field-error" role="alert">
            {error}
          </p>
        ) : null}
        <p id="hold-hours-hint" className="em-field-hint">
          Counted from the moment the buyer gets the order. Orders already delivered keep their old time.
        </p>
      </div>
      <SaveButton pending={pending} />
    </form>
  );
}

export function CommissionForm({ standardRate, newSellerRate }: { standardRate: number; newSellerRate: number }) {
  const [state, formAction, pending] = useToastAction(saveCommissionAction);
  const toPercent = (rate: number) => String(Math.round(rate * 10_000) / 100);
  const [standard, setStandard] = useState(toPercent(standardRate));
  const [discount, setDiscount] = useState(newSellerRate < standardRate);
  const [newSeller, setNewSeller] = useState(toPercent(newSellerRate));
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  const percent = Number(standard);
  const example =
    standard.trim() !== "" && percent >= 0 && percent <= SETTINGS_LIMITS.maxCommissionPercent
      ? calculateCommission(EXAMPLE_PRICE, percent / 100)
      : null;

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4">
      <div>
        <label htmlFor="standard-percent" className="em-label">
          Commission on each sale
        </label>
        <div className="flex items-center gap-3">
          <input
            id="standard-percent"
            name="standardPercent"
            type="number"
            inputMode="decimal"
            min={0}
            max={SETTINGS_LIMITS.maxCommissionPercent}
            step="0.01"
            required
            value={standard}
            onChange={(event) => setStandard(event.target.value)}
            className="em-input w-36 tabular-nums"
            aria-invalid={Boolean(errors.standardPercent)}
          />
          <span className="text-sm font-medium text-ink-muted">%</span>
        </div>
        {errors.standardPercent?.[0] ? (
          <p className="em-field-error" role="alert">
            {errors.standardPercent[0]}
          </p>
        ) : null}
        {example ? (
          <p className="em-field-hint">
            Example: on a {formatETB(EXAMPLE_PRICE)} sale you keep {formatETB(example.platformFee)} and the seller gets{" "}
            {formatETB(example.sellerEarning)}.
          </p>
        ) : null}
      </div>

      <div className="rounded-xl border border-line p-4">
        <label className="flex cursor-pointer items-start gap-3 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            name="newSellerDiscount"
            checked={discount}
            onChange={(event) => setDiscount(event.target.checked)}
            className="mt-0.5 size-5 rounded border-line text-brand focus:ring-brand/40"
          />
          Lower commission for new sellers in their first 90 days
        </label>
        {discount ? (
          <div className="mt-3">
            <label htmlFor="new-seller-percent" className="em-label">
              New seller commission
            </label>
            <div className="flex items-center gap-3">
              <input
                id="new-seller-percent"
                name="newSellerPercent"
                type="number"
                inputMode="decimal"
                min={0}
                max={SETTINGS_LIMITS.maxCommissionPercent}
                step="0.01"
                required
                value={newSeller}
                onChange={(event) => setNewSeller(event.target.value)}
                className="em-input w-36 tabular-nums"
                aria-invalid={Boolean(errors.newSellerPercent)}
              />
              <span className="text-sm font-medium text-ink-muted">%</span>
            </div>
            {errors.newSellerPercent?.[0] ? (
              <p className="em-field-error" role="alert">
                {errors.newSellerPercent[0]}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <p className="em-field-hint">Used for new orders. Orders already placed keep the commission they had.</p>
      <SaveButton pending={pending} />
    </form>
  );
}
