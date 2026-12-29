"use client";

import { useId, useRef, useState } from "react";
import { IconCircleCheck, IconLoader2, IconUpload, IconX } from "@tabler/icons-react";
import { toast } from "@/components/shadcn/sonner";
import { UPLOAD_RULES, type UploadPurpose } from "@/config/marketplace";
import { formatFileSize } from "@/lib/utils/badges";
import { cn } from "@/lib/utils/cn";
import type { UploadedFileRef } from "@/types";

export interface FileUploadFieldProps {
  purpose: UploadPurpose;
  /** Hidden input name carrying the uploaded fileId (for plain <form> integration). */
  name?: string;
  /** Controlled value (fileId + metadata) — optional. */
  value?: UploadedFileRef | null;
  onChange?: (file: UploadedFileRef | null) => void;
  /** Pass `false` to hide the label (the field is labelled elsewhere). */
  label?: string | false;
  hint?: string;
  /** Override the default accept attribute derived from UPLOAD_RULES. */
  accept?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  /** Small inline variant (e.g. dispute evidence). */
  compact?: boolean;
}

const PURPOSE_LABELS: Record<UploadPurpose, string> = {
  PAYMENT_RECEIPT: "Upload payment receipt",
  PRODUCT_FILE: "Upload product file",
  KYC_DOCUMENT: "Upload ID or business document",
  ORDER_DELIVERABLE: "Upload order deliverable",
  DISPUTE_EVIDENCE: "Upload evidence (optional)",
};

/**
 * Client-side uploader for private files. Posts multipart form-data to
 * POST /api/upload and stores the returned FileAsset id in a hidden input.
 * Private files are never exposed publicly — authorised users fetch them via
 * /api/downloads/[fileId].
 */
export function FileUploadField({
  purpose,
  name = "fileId",
  value,
  onChange,
  label,
  hint,
  accept,
  required = false,
  disabled = false,
  className,
  compact = false,
}: FileUploadFieldProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [internalFile, setInternalFile] = useState<UploadedFileRef | null>(null);

  const file = value !== undefined ? value : internalFile;
  const rules = UPLOAD_RULES[purpose];

  const updateFile = (next: UploadedFileRef | null) => {
    if (value === undefined) setInternalFile(next);
    onChange?.(next);
  };

  const handleSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    if (!selected) return;
    setError(null);

    if (selected.size > rules.maxBytes) {
      setError(`File is too large. Maximum size is ${formatFileSize(rules.maxBytes)}.`);
      event.target.value = "";
      return;
    }

    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", selected);
      body.append("purpose", purpose);
      const response = await fetch("/api/upload", { method: "POST", body });
      const payload = (await response.json().catch(() => null)) as
        | { file?: UploadedFileRef; error?: string }
        | null;
      if (!response.ok || !payload?.file) {
        throw new Error(payload?.error || "Upload failed. Please try another file.");
      }
      updateFile(payload.file);
    } catch (uploadError) {
      const message = uploadError instanceof Error ? uploadError.message : "Upload failed. Please try again.";
      setError(message);
      toast.error(message);
      if (inputRef.current) inputRef.current.value = "";
    } finally {
      setUploading(false);
    }
  };

  const clear = () => {
    updateFile(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const acceptAttribute =
    accept ?? [...rules.extensions, ...rules.mimeTypes].join(",");

  return (
    <div className={cn("w-full", className)}>
      {label !== false ? (
        <label htmlFor={inputId} className="em-label">
          {label ?? PURPOSE_LABELS[purpose]}
          {required ? <span className="ml-0.5 text-danger">*</span> : null}
        </label>
      ) : null}

      {name ? <input type="hidden" name={name} value={file?.fileId ?? ""} /> : null}

      {file ? (
        <div
          className={cn(
            "flex items-center gap-3 rounded-xl border border-brand/25 bg-brand-light/50 px-3.5 py-2.5",
            compact && "px-3 py-2",
          )}
        >
          <IconCircleCheck className="size-5 shrink-0 text-brand" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink">{file.fileName}</p>
            <p className="text-xs text-ink-muted">{formatFileSize(file.sizeBytes)} · uploaded</p>
          </div>
          {!disabled ? (
            <button
              type="button"
              onClick={clear}
              aria-label="Remove uploaded file"
              className="focus-ring rounded-lg p-1.5 text-ink-muted transition hover:bg-white hover:text-danger"
            >
              <IconX className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : (
        <label
          htmlFor={inputId}
          className={cn(
            "focus-within:ring-2 focus-within:ring-brand/30 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line bg-white px-3.5 py-3 text-sm transition hover:border-brand/50 hover:bg-brand-light/20",
            (uploading || disabled) && "pointer-events-none opacity-70",
            compact && "px-3 py-2.5",
          )}
        >
          {uploading ? (
            <IconLoader2 className="size-5 shrink-0 animate-spin text-brand" aria-hidden="true" />
          ) : (
            <IconUpload className="size-5 shrink-0 text-brand" aria-hidden="true" />
          )}
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-ink">
              {uploading ? "Uploading…" : "Choose a file"}
            </span>
            <span className="block text-xs text-ink-muted">
              {rules.extensions.join(", ")} · up to {formatFileSize(rules.maxBytes)}
            </span>
          </span>
        </label>
      )}

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={acceptAttribute}
        onChange={handleSelect}
        disabled={disabled || uploading}
        className="sr-only"
      />

      {error ? (
        <p className="em-field-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="em-field-hint">{hint}</p>
      ) : null}
    </div>
  );
}

export default FileUploadField;
