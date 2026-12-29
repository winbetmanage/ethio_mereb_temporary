"use client";

import { useId, useState } from "react";
import { IconLoader2, IconPhotoPlus, IconRefresh } from "@tabler/icons-react";
import { updateProductCoverAction } from "@/actions/seller-product.actions";
import { toast } from "@/components/shadcn/sonner";
import { COVER_ACCEPT, coverFit } from "@/lib/utils/cover";
import { cn } from "@/lib/utils/cn";
import { useCoverUpload } from "./useCoverUpload";

export interface CoverPickerProps {
  url: string | null;
  /** When set, a new cover is saved on this product straight away. */
  productId?: string;
  onChange?: (url: string) => void;
  /** "button" shows only the button, for the product list. */
  variant?: "field" | "button";
  disabled?: boolean;
}

/** Choose or replace a product's front cover. */
export function CoverPicker({ url, productId, onChange, variant = "field", disabled = false }: CoverPickerProps) {
  const id = useId();
  const { upload, uploading } = useCoverUpload();
  const [saving, setSaving] = useState(false);
  const busy = uploading || saving;

  const choose = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    const next = await upload(file);
    input.value = ""; // so the same picture can be chosen again
    if (!next) return;

    if (productId) {
      setSaving(true);
      try {
        const result = await updateProductCoverAction(productId, next);
        if (!result?.ok) {
          toast.error(result?.message ?? "The cover could not be saved.");
          return;
        }
        toast.success(result.message ?? "Cover updated.");
      } catch {
        toast.error("The connection dropped. Please try again.");
        return;
      } finally {
        setSaving(false);
      }
    }
    onChange?.(next);
  };

  const Icon = busy ? IconLoader2 : url ? IconRefresh : IconPhotoPlus;
  const button = (
    <label
      htmlFor={id}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-line bg-white font-semibold text-ink shadow-sm transition hover:border-brand/40 hover:text-brand-dark has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand has-[:focus-visible]:ring-offset-2",
        variant === "button" ? "h-9 px-3.5 text-sm" : "h-11 px-4 text-[15px]",
        (busy || disabled) && "pointer-events-none opacity-60",
      )}
    >
      <Icon className={cn("size-4", busy && "animate-spin")} aria-hidden="true" />
      <span aria-live="polite">{busy ? "Saving cover…" : url ? "Change cover" : "Add cover"}</span>
      <input
        id={id}
        type="file"
        accept={COVER_ACCEPT}
        onChange={choose}
        disabled={busy || disabled}
        className="sr-only"
      />
    </label>
  );

  if (variant === "button") return button;

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="flex aspect-[3/4] w-36 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-brand-light/50">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="Front cover" className={cn("size-full", coverFit(url))} />
        ) : (
          <IconPhotoPlus className="size-8 text-brand-dark opacity-60" aria-hidden="true" />
        )}
      </div>
      <div className="space-y-2.5">
        {button}
        <p className="em-field-hint">
          JPG, PNG or WebP, up to 10 MB. We make it smaller for you.
          {productId ? " A new cover is saved right away." : ""}
        </p>
      </div>
    </div>
  );
}
