"use client";

import { startTransition, useEffect, useState, type FormEvent } from "react";
import { IconCheck, IconCopy, IconLoader2, IconShieldCheck } from "@tabler/icons-react";
import { placeOrderAction, resubmitPaymentProofAction } from "@/actions/checkout.actions";
import { FileUploadField } from "@/components/shared/FileUploadField";
import { Button } from "@/components/ui/Button";
import { useToastAction } from "@/lib/hooks/useToastAction";
import { cn } from "@/lib/utils/cn";
import { formatETB } from "@/lib/utils/money";
import type { PaymentAccountView, UploadedFileRef } from "@/types";

export interface ManualPaymentFormProps {
  mode: "checkout" | "resubmit";
  /** The visible accounts. The form is only shown when there is at least one. */
  accounts: PaymentAccountView[];
  amount: string;
  /** Required in resubmit mode. */
  orderId?: string;
  /** Checkout only: the buyer's own phone, saved on the order. */
  buyerPhone?: string | null;
  initialPayerName?: string | null;
}

function StepTitle({ number, children }: { number: number; children: string }) {
  return (
    <span className="flex items-center gap-2 text-base font-bold text-ink">
      <span className="inline-flex size-6 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
        {number}
      </span>
      {children}
    </span>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-white px-4 py-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-ink-muted">{label}</p>
        <p className="break-all text-base font-bold tabular-nums text-ink">{value}</p>
      </div>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${label.toLowerCase()}`}
        className="focus-ring inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-sm font-medium text-ink-muted transition hover:border-brand/40 hover:text-brand-dark"
      >
        {copied ? (
          <IconCheck className="size-4 text-brand" aria-hidden="true" />
        ) : (
          <IconCopy className="size-4" aria-hidden="true" />
        )}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

/**
 * Pay one of the company accounts, then prove it with the transaction ID or a
 * screenshot. Used at checkout (creates the order) and again after a rejection.
 */
export function ManualPaymentForm({
  mode,
  accounts,
  amount,
  orderId,
  buyerPhone,
  initialPayerName,
}: ManualPaymentFormProps) {
  const [state, formAction, pending] = useToastAction(
    mode === "checkout" ? placeOrderAction : resubmitPaymentProofAction,
  );
  const [chosenId, setChosenId] = useState(accounts[0]?.id);
  const [transactionRef, setTransactionRef] = useState("");
  const [payerName, setPayerName] = useState(initialPayerName ?? "");
  const [buyerNote, setBuyerNote] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [receipt, setReceipt] = useState<UploadedFileRef | null>(null);
  const [proofMissing, setProofMissing] = useState(false);
  // Until the page has finished loading, the browser would reload it instead of
  // sending the payment, and the buyer could believe it was sent.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  const account = accounts.find((item) => item.id === chosenId) ?? accounts[0];
  if (!account) return null;

  const fieldErrors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const fieldError = (name: string) =>
    fieldErrors[name]?.[0] ? (
      <p className="em-field-error" role="alert">
        {fieldErrors[name][0]}
      </p>
    ) : null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!transactionRef.trim() && !receipt) {
      setProofMissing(true);
      return;
    }
    const formData = new FormData();
    formData.set("accountId", account.id);
    formData.set("transactionRef", transactionRef);
    formData.set("payerName", payerName);
    formData.set("receiptFileId", receipt?.fileId ?? "");
    if (mode === "resubmit") {
      formData.set("orderId", orderId ?? "");
    } else {
      formData.set("buyerPhone", buyerPhone ?? "");
      formData.set("buyerNote", buyerNote);
      if (acceptTerms) formData.set("acceptTerms", "on");
    }
    startTransition(() => formAction(formData));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <fieldset>
        <legend>
          <StepTitle number={1}>Send the money</StepTitle>
        </legend>

        {accounts.length > 1 ? (
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label="Pay with">
            {accounts.map((item) => {
              const active = item.id === account.id;
              const shared = accounts.filter((other) => other.provider === item.provider).length > 1;
              return (
                <label
                  key={item.id}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-2 rounded-xl border p-3.5 transition focus-within:ring-2 focus-within:ring-brand/40",
                    active ? "border-brand bg-brand-light/60" : "border-line bg-white hover:border-brand/40",
                  )}
                >
                  <input
                    type="radio"
                    name="account"
                    value={item.id}
                    checked={active}
                    onChange={() => setChosenId(item.id)}
                    className="sr-only"
                  />
                  <span className="min-w-0">
                    <span className="block break-words text-sm font-semibold text-ink">{item.provider}</span>
                    {shared ? (
                      <span className="block text-xs tabular-nums text-ink-muted">…{item.accountNumber.slice(-4)}</span>
                    ) : null}
                  </span>
                  {active ? <IconCheck className="size-4 shrink-0 text-brand" stroke={3} aria-hidden="true" /> : null}
                </label>
              );
            })}
          </div>
        ) : null}
        {fieldError("accountId")}

        <div className="mt-4 rounded-2xl border border-brand/25 bg-brand-light/60 p-4">
          <p className="text-sm text-ink">Send exactly</p>
          <p className="text-3xl font-extrabold tabular-nums tracking-tight text-ink">{formatETB(amount)}</p>
          <div className="mt-3 grid gap-2">
            <CopyRow label={`${account.provider} number`} value={account.accountNumber} />
            <CopyRow label="Name on the account" value={account.accountName} />
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend>
          <StepTitle number={2}>Tell us you paid</StepTitle>
        </legend>
        <p className="text-sm text-ink-muted">Give the transaction ID or a screenshot. One is enough.</p>

        <div>
          <label htmlFor="mpf-ref" className="em-label">
            Transaction ID
          </label>
          <input
            id="mpf-ref"
            type="text"
            value={transactionRef}
            onChange={(event) => {
              setTransactionRef(event.target.value);
              setProofMissing(false);
            }}
            maxLength={80}
            autoComplete="off"
            autoCapitalize="characters"
            className="em-input"
            aria-invalid={Boolean(fieldErrors.transactionRef)}
          />
          {fieldError("transactionRef")}
        </div>

        <p className="flex items-center gap-3 text-sm font-medium text-ink-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
          or
        </p>

        <div>
          <FileUploadField
            purpose="PAYMENT_RECEIPT"
            name=""
            label="Screenshot of the payment"
            value={receipt}
            onChange={(file) => {
              setReceipt(file);
              setProofMissing(false);
            }}
            disabled={pending}
          />
          {fieldError("receiptFileId")}
        </div>

        {proofMissing ? (
          <p className="em-field-error" role="alert">
            Enter the transaction ID or upload a screenshot.
          </p>
        ) : null}

        <div>
          <label htmlFor="mpf-payer" className="em-label">
            Name of the person who paid <span className="font-normal text-ink-muted">(optional)</span>
          </label>
          <input
            id="mpf-payer"
            type="text"
            value={payerName}
            onChange={(event) => setPayerName(event.target.value)}
            maxLength={120}
            autoComplete="name"
            className="em-input"
          />
          {fieldError("payerName")}
        </div>

        {mode === "checkout" ? (
          <>
            <div>
              <label htmlFor="mpf-note" className="em-label">
                Note for the seller <span className="font-normal text-ink-muted">(optional)</span>
              </label>
              <input
                id="mpf-note"
                type="text"
                value={buyerNote}
                onChange={(event) => setBuyerNote(event.target.value)}
                maxLength={500}
                className="em-input"
              />
              {fieldError("buyerNote")}
            </div>

            <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-ink">
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(event) => setAcceptTerms(event.target.checked)}
                required
                className="mt-0.5 size-5 rounded border-line text-brand focus:ring-brand/40"
              />
              <span>
                I sent the money and I agree to the{" "}
                <a href="/legal/terms" target="_blank" className="em-link">
                  Terms
                </a>{" "}
                and{" "}
                <a href="/legal/refund" target="_blank" className="em-link">
                  Refund Policy
                </a>
                .
              </span>
            </label>
            {fieldError("acceptTerms")}
          </>
        ) : null}
      </fieldset>

      <Button type="submit" size="lg" fullWidth disabled={pending || !ready}>
        {pending ? (
          <IconLoader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <IconShieldCheck className="size-4" aria-hidden="true" />
        )}
        {pending ? "Sending…" : "I have paid"}
      </Button>
    </form>
  );
}

export default ManualPaymentForm;
