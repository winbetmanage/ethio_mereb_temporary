"use client";

import { IconLoader2, IconShieldCheck, IconUpload } from "@tabler/icons-react";
import { submitKycAction } from "@/actions/seller-order.actions";
import { FileUploadField } from "@/components/shared/FileUploadField";
import { Button } from "@/components/ui/Button";
import { useToastAction } from "@/lib/hooks/useToastAction";
import type { KycStatus } from "@/types";

export interface KycFormProps {
  kycStatus: KycStatus;
  /** Passed from the server page (KYC_ID_TYPES lives in payout.service.ts — server only). */
  idTypes: readonly { value: string; label: string }[];
}

/** KYC document submission form (identity + optional business licence). */
export function KycForm({ kycStatus, idTypes }: KycFormProps) {
  const [state, formAction, pending] = useToastAction(submitKycAction);

  if (kycStatus === "VERIFIED") {
    return (
      <div className="rounded-2xl border border-brand/25 bg-brand-light/60 px-4 py-4 text-sm text-brand-dark">
        <p className="flex items-center gap-2 font-semibold">
          <IconShieldCheck className="size-5" aria-hidden="true" />
          Your identity is verified
        </p>
        <p className="mt-1 text-xs leading-5">
          KYC is complete. Your payouts are unlocked for as long as you remain in good standing.
        </p>
      </div>
    );
  }

  if (kycStatus === "PENDING") {
    return (
      <div className="rounded-2xl border border-accent/30 bg-accent-soft px-4 py-4 text-sm text-accent-dark">
        <p className="flex items-center gap-2 font-semibold">
          <IconShieldCheck className="size-5" aria-hidden="true" />
          Your KYC submission is under review
        </p>
        <p className="mt-1 text-xs leading-5">
          We will update this page once an admin verifies your documents. You don&apos;t need to submit again.
        </p>
      </div>
    );
  }

  const fieldErrors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const err = (key: string) => fieldErrors[key]?.[0];

  return (
    <form action={formAction} className="space-y-4">
      {kycStatus === "REJECTED" ? (
        <div className="rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-3 text-sm text-danger">
          Your previous submission was rejected. Check the reviewer notes above and submit updated documents.
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="kyc-legal-name" className="em-label">
            Full legal name (as on your ID)<span className="ml-0.5 text-danger">*</span>
          </label>
          <input
            id="kyc-legal-name"
            name="legalName"
            type="text"
            required
            minLength={3}
            maxLength={160}
            autoComplete="name"
            className="em-input"
            aria-invalid={Boolean(err("legalName"))}
          />
          {err("legalName") ? <p className="em-field-error" role="alert">{err("legalName")}</p> : null}
        </div>

        <div>
          <label htmlFor="kyc-id-type" className="em-label">
            ID type<span className="ml-0.5 text-danger">*</span>
          </label>
          <select id="kyc-id-type" name="idType" required defaultValue="" className="em-select">
            <option value="" disabled>
              Choose an ID type
            </option>
            {idTypes.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
          {err("idType") ? <p className="em-field-error" role="alert">{err("idType")}</p> : null}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="kyc-id-number" className="em-label">
            ID number<span className="ml-0.5 text-danger">*</span>
          </label>
          <input
            id="kyc-id-number"
            name="idNumber"
            type="text"
            required
            minLength={4}
            maxLength={60}
            autoComplete="off"
            className="em-input"
            aria-invalid={Boolean(err("idNumber"))}
          />
          {err("idNumber") ? <p className="em-field-error" role="alert">{err("idNumber")}</p> : null}
        </div>

        <FileUploadField
          purpose="KYC_DOCUMENT"
          name="documentFileId"
          label="ID document"
          hint="A clear photo or PDF of the front of your ID. JPEG, PNG, WebP or PDF up to 10 MB."
          required
          disabled={pending}
        />
        <FileUploadField
          purpose="KYC_DOCUMENT"
          name="businessLicenseFileId"
          label="Business licence (optional)"
          hint="If you registered a business, attach the licence to speed up verification."
          disabled={pending}
        />
      </div>
      {err("documentFileId") ? <p className="em-field-error" role="alert">{err("documentFileId")}</p> : null}
      {err("businessLicenseFileId") ? <p className="em-field-error" role="alert">{err("businessLicenseFileId")}</p> : null}

      {state && !state.ok && state.message && !err("documentFileId") ? (
        <p className="rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger" role="alert">
          {state.message}
        </p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? <IconLoader2 className="size-4 animate-spin" aria-hidden="true" /> : <IconUpload className="size-4" aria-hidden="true" />}
        Submit for verification
      </Button>
      <p className="text-xs leading-5 text-ink-muted">
        Documents are stored privately and only visible to authorised Ethiomereb reviewers. They are never shown to
        buyers or on your public storefront.
      </p>
    </form>
  );
}

export default KycForm;
