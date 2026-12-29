"use client";

import Link from "next/link";
import {
  IconAlertCircle,
  IconCircleCheck,
  IconDeviceFloppy,
  IconLoader2,
  IconSend,
} from "@tabler/icons-react";
import { becomeSellerAction, updateStoreAction } from "@/actions/auth.actions";
import { Button } from "@/components/ui/Button";
import { keepValuesOnSubmit, useToastAction } from "@/lib/hooks/useToastAction";
import { cn } from "@/lib/utils/cn";

export interface SellerApplicationDefaults {
  storeName?: string;
  tagline?: string | null;
  bio?: string | null;
  region?: string | null;
  city?: string | null;
  phone?: string | null;
}

export interface SellerApplicationFormProps {
  defaults?: SellerApplicationDefaults;
  /** The commission in words, for the terms checkbox of the public application. */
  commissionSummary?: string;
  /** "apply" is the public application; "edit" is Store details in the dashboard. */
  mode?: "apply" | "edit";
  nameLocked?: boolean;
  submitLabel?: string;
}

const REGIONS = [
  "Addis Ababa",
  "Afar",
  "Amhara",
  "Benishangul-Gumuz",
  "Central Ethiopia",
  "Dire Dawa",
  "Gambela",
  "Harari",
  "Oromia",
  "Sidama",
  "Somali",
  "South Ethiopia",
  "South West Ethiopia",
  "Tigray",
];

/** Seller onboarding application (also used for re-applying after a rejection). */
export function SellerApplicationForm({
  defaults,
  commissionSummary,
  mode = "apply",
  nameLocked = false,
  submitLabel = "Submit seller application",
}: SellerApplicationFormProps) {
  const editing = mode === "edit";
  const [state, formAction, pending] = useToastAction(editing ? updateStoreAction : becomeSellerAction);

  if (state?.ok && !editing) {
    return (
      <div className="em-card p-6 text-center sm:p-8">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand-light text-brand-dark">
          <IconCircleCheck className="size-7" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-xl font-bold text-ink">Application received</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-muted">
          {state.message ?? "An admin will review your store shortly."} While you wait, you can browse the
          seller guide to prepare your first listing.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Button href="/seller-guide" variant="outline">
            Read the seller guide
          </Button>
          <Button href="/">Back to storefront</Button>
        </div>
      </div>
    );
  }

  const SubmitIcon = editing ? IconDeviceFloppy : IconSend;
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const err = (key: string) => errors[key]?.[0];

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-6" noValidate>
      {state && !state.ok && state.message ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-3 text-sm text-danger"
        >
          <IconAlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      ) : null}

      {/* Store profile */}
      <section className="em-card p-5 sm:p-6">
        <h2 className="text-base font-bold text-ink">Your store</h2>
        <p className="mt-1 text-sm text-ink-muted">This is what buyers see on your public seller page.</p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="seller-store-name" className="em-label">
              Store name
            </label>
            <input
              id="seller-store-name"
              name="storeName"
              type="text"
              required
              minLength={3}
              maxLength={60}
              defaultValue={defaults?.storeName ?? ""}
              readOnly={nameLocked}
              placeholder="e.g. Abyssinia Design Studio"
              className="em-input read-only:bg-surface-muted read-only:text-ink-muted"
              aria-invalid={Boolean(err("storeName"))}
            />
            {err("storeName") ? (
              <p className="em-field-error" role="alert">{err("storeName")}</p>
            ) : nameLocked ? (
              <p className="em-field-hint">Contact support to change the name of an approved store.</p>
            ) : null}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="seller-tagline" className="em-label">
              Tagline <span className="font-normal text-ink-faint">(optional)</span>
            </label>
            <input
              id="seller-tagline"
              name="tagline"
              type="text"
              maxLength={140}
              defaultValue={defaults?.tagline ?? ""}
              placeholder="One sentence about what you make."
              className="em-input"
              aria-invalid={Boolean(err("tagline"))}
            />
            {err("tagline") ? <p className="em-field-error" role="alert">{err("tagline")}</p> : null}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="seller-bio" className="em-label">
              About your work
            </label>
            <textarea
              id="seller-bio"
              name="bio"
              rows={5}
              required
              minLength={40}
              maxLength={2000}
              defaultValue={defaults?.bio ?? ""}
              placeholder="Describe your experience, the kind of products or fixed-scope services you deliver, and how you work with buyers."
              className="em-textarea"
              aria-invalid={Boolean(err("bio"))}
            />
            {err("bio") ? (
              <p className="em-field-error" role="alert">{err("bio")}</p>
            ) : (
              <p className="em-field-hint">At least 40 characters. Buyers read this before ordering.</p>
            )}
          </div>

          <div>
            <label htmlFor="seller-region" className="em-label">
              Region
            </label>
            <input
              id="seller-region"
              name="region"
              type="text"
              list="seller-regions"
              required
              minLength={2}
              maxLength={80}
              defaultValue={defaults?.region ?? ""}
              placeholder="e.g. Addis Ababa"
              className="em-input"
              aria-invalid={Boolean(err("region"))}
            />
            <datalist id="seller-regions">
              {REGIONS.map((region) => (
                <option key={region} value={region} />
              ))}
            </datalist>
            {err("region") ? <p className="em-field-error" role="alert">{err("region")}</p> : null}
          </div>

          <div>
            <label htmlFor="seller-city" className="em-label">
              City or town
            </label>
            <input
              id="seller-city"
              name="city"
              type="text"
              required
              minLength={2}
              maxLength={80}
              defaultValue={defaults?.city ?? ""}
              placeholder="e.g. Bole, Addis Ababa"
              className="em-input"
              aria-invalid={Boolean(err("city"))}
            />
            {err("city") ? <p className="em-field-error" role="alert">{err("city")}</p> : null}
          </div>

          <div>
            <label htmlFor="seller-phone" className="em-label">
              Business phone
            </label>
            <input
              id="seller-phone"
              name="phone"
              type="tel"
              required
              defaultValue={defaults?.phone ?? ""}
              placeholder="0912345678"
              className="em-input"
              aria-invalid={Boolean(err("phone"))}
            />
            {err("phone") ? (
              <p className="em-field-error" role="alert">{err("phone")}</p>
            ) : (
              <p className="em-field-hint">Ethiopian mobile number, e.g. 0912345678 or +251912345678.</p>
            )}
          </div>
        </div>
      </section>

      {/* Terms */}
      <section className={editing ? undefined : "em-card p-5 sm:p-6"}>
        {editing ? null : (
          <>
        <label htmlFor="seller-terms" className="flex items-start gap-2.5 text-sm text-ink-muted">
          <input
            id="seller-terms"
            name="acceptSellerTerms"
            type="checkbox"
            value="on"
            className="mt-0.5 size-4 rounded border-line text-brand focus:ring-brand/40"
            aria-invalid={Boolean(err("acceptSellerTerms"))}
          />
          <span>
            I have read and agree to the{" "}
            <Link href="/legal/seller-terms" className="em-link" target="_blank">
              Seller Terms
            </Link>
            , including the commission{commissionSummary ? ` (${commissionSummary})` : ""}, the escrow release rules and the
            weekly payout schedule.
          </span>
        </label>
        {err("acceptSellerTerms") ? (
          <p className="em-field-error" role="alert">{err("acceptSellerTerms")}</p>
        ) : null}
          </>
        )}

        <div className={cn("flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", !editing && "mt-5")}>
          {editing ? null : (
            <Button href="/" variant="outline" type="button">
              Cancel
            </Button>
          )}
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? (
              <IconLoader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <SubmitIcon className="size-4" aria-hidden="true" />
            )}
            {pending ? "Saving…" : submitLabel}
          </Button>
        </div>
      </section>
    </form>
  );
}

export default SellerApplicationForm;
