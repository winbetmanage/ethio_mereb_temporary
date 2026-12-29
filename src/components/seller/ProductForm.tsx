"use client";

import { startTransition, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  IconCheck,
  IconDeviceFloppy,
  IconFileText,
  IconInfoCircle,
  IconLink,
  IconListCheck,
  IconLoader2,
  IconPlus,
  IconSend,
  IconTrash,
  IconUpload,
  IconX,
} from "@tabler/icons-react";
import { saveProductAction } from "@/actions/seller-product.actions";
import { FileUploadField } from "@/components/shared/FileUploadField";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { DEFAULT_CATEGORY_SLUG, PRIMARY_CATEGORIES } from "@/config/categories";
import { MARKETPLACE_RULES, PRODUCT_TYPES } from "@/config/marketplace";
import { useToastAction } from "@/lib/hooks/useToastAction";
import { formatFileSize } from "@/lib/utils/badges";
import { cn } from "@/lib/utils/cn";
import type { ProductType, SellerProductFileInput, SellerProductForEdit } from "@/types";
import { CoverPicker } from "./CoverPicker";
import { EarningsEstimator } from "./EarningsEstimator";

export interface ProductFormProps {
  /** Edit mode when provided; create mode otherwise. */
  initial?: SellerProductForEdit | null;
  commissionRate: string;
  isNewSeller: boolean;
  newSellerWindowEndsAt?: string | null;
  /** Today's date as YYYY-MM-DD (server-provided to keep SSR and client in sync). */
  today: string;
}

type SubmitIntent = "draft" | "submit";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="em-field-error" role="alert">
      {message}
    </p>
  );
}

function SectionCard({
  step,
  title,
  description,
  children,
}: {
  step: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="em-card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-light text-xs font-bold text-brand-dark">
          {step}
        </span>
        <div>
          <h2 className="text-base font-bold text-ink">{title}</h2>
          {description ? <p className="mt-1 text-sm leading-6 text-ink-muted">{description}</p> : null}
        </div>
      </div>
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  );
}

/** Editable list of short strings (deliverables / website features). */
function ListEditor({
  id,
  label,
  placeholder,
  hint,
  items,
  onChange,
  error,
  max,
  disabled,
}: {
  id: string;
  label: string;
  placeholder: string;
  hint?: string;
  items: string[];
  onChange: (items: string[]) => void;
  error?: string;
  max: number;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState("");

  const add = () => {
    const value = draft.trim();
    if (!value) return;
    if (items.length >= max) return;
    if (items.some((item) => item.toLowerCase() === value.toLowerCase())) {
      setDraft("");
      return;
    }
    onChange([...items, value.slice(0, 160)]);
    setDraft("");
  };

  return (
    <div>
      <label htmlFor={id} className="em-label">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
          maxLength={160}
          placeholder={placeholder}
          disabled={disabled || items.length >= max}
          className="em-input"
        />
        <Button type="button" variant="outline" onClick={add} disabled={disabled || draft.trim().length === 0 || items.length >= max}>
          <IconPlus className="size-4" aria-hidden="true" />
          Add
        </Button>
      </div>
      {error ? (
        <p className="em-field-error" role="alert">{error}</p>
      ) : hint ? (
        <p className="em-field-hint">{hint}</p>
      ) : null}
      {items.length > 0 ? (
        <ul className="mt-2.5 flex flex-wrap gap-2">
          {items.map((item, index) => (
            <li
              key={`${item}-${index}`}
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-brand/20 bg-brand-light/60 py-1 pl-3 pr-1.5 text-sm text-brand-dark"
            >
              <span className="truncate">{item}</span>
              <button
                type="button"
                onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))}
                aria-label={`Remove ${item}`}
                disabled={disabled}
                className="focus-ring rounded-full p-0.5 transition hover:bg-white"
              >
                <IconX className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * Create / edit product form used by sellers. Controlled fields are bundled
 * into a JSON `payload` field and submitted to saveProductAction, which
 * re-validates everything with productPayloadSchema.
 */
export function ProductForm({
  initial = null,
  commissionRate,
  isNewSeller,
  newSellerWindowEndsAt,
  today,
}: ProductFormProps) {
  const [state, formAction, pending] = useToastAction(saveProductAction);
  const intentRef = useRef<SubmitIntent>("submit");

  // ---- basics ----
  const [title, setTitle] = useState(initial?.title ?? "");
  const [categorySlug, setCategorySlug] = useState<string>(initial?.categorySlug ?? DEFAULT_CATEGORY_SLUG);
  const [type, setType] = useState<ProductType>(initial?.type ?? "DIGITAL_DOWNLOAD");
  const [shortDescription, setShortDescription] = useState(initial?.shortDescription ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");

  // ---- pricing ----
  const [price, setPrice] = useState(initial?.price ?? "");
  const [compareAtPrice, setCompareAtPrice] = useState(initial?.compareAtPrice ?? "");

  // ---- media & files ----
  const [cover, setCover] = useState<string | null>(initial?.imageUrls[0] ?? null);
  const [imageUrls, setImageUrls] = useState<string[]>(initial?.imageUrls.slice(1) ?? []);
  const [imageInput, setImageInput] = useState("");
  const [imageError, setImageError] = useState<string | null>(null);
  const [files, setFiles] = useState<SellerProductFileInput[]>(initial?.files ?? []);

  // ---- scope (service / website / preorder) ----
  const [deliveryDays, setDeliveryDays] = useState(initial?.deliveryDays != null ? String(initial.deliveryDays) : "");
  const [revisionsIncluded, setRevisionsIncluded] = useState(
    initial?.revisionsIncluded != null ? String(initial.revisionsIncluded) : "",
  );
  const [scopeSummary, setScopeSummary] = useState(initial?.scopeSummary ?? "");
  const [deliverables, setDeliverables] = useState<string[]>(initial?.deliverables ?? []);
  const [buyerRequirements, setBuyerRequirements] = useState(initial?.buyerRequirements ?? "");
  const [supportPeriodDays, setSupportPeriodDays] = useState(
    initial?.supportPeriodDays != null ? String(initial.supportPeriodDays) : "",
  );
  const [websitePages, setWebsitePages] = useState(initial?.websitePages != null ? String(initial.websitePages) : "");
  const [websiteFeatures, setWebsiteFeatures] = useState<string[]>(initial?.websiteFeatures ?? []);
  const [preorderReleaseDate, setPreorderReleaseDate] = useState(initial?.preorderReleaseDate ?? "");

  const typeConfig = PRODUCT_TYPES.find((item) => item.value === type) ?? PRODUCT_TYPES[0];
  const requiresScope = typeConfig.requiresScope;
  const isDigital = type === "DIGITAL_DOWNLOAD";
  const isService = type === "SERVICE_PACK";
  const isWebsite = type === "WEBSITE_PACK";
  const isPreorder = type === "PREORDER";
  const isEditing = Boolean(initial?.id);

  const fieldErrors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const errorFor = (key: string) => fieldErrors[`product.${key}`]?.[0] ?? fieldErrors[key]?.[0];
  const genericError = state && !state.ok ? state.message : null;

  // ---- image helpers ----
  const addImage = () => {
    const url = imageInput.trim();
    if (!url) return;
    if (imageUrls.length >= 5) {
      setImageError("You can add up to 5 more pictures.");
      return;
    }
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:") throw new Error("not https");
    } catch {
      setImageError("Image URLs must be valid https:// links.");
      return;
    }
    if (url === cover || imageUrls.includes(url)) {
      setImageError("That image is already added.");
      return;
    }
    setImageUrls((previous) => [...previous, url]);
    setImageInput("");
    setImageError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submit = intentRef.current === "submit";

    const payload = {
      ...(initial?.id ? { productId: initial.id } : {}),
      submit,
      product: {
        title,
        shortDescription,
        description,
        categorySlug,
        type,
        price,
        compareAtPrice,
        imageUrls: cover ? [cover, ...imageUrls] : imageUrls,
        deliveryDays: requiresScope ? deliveryDays : "",
        revisionsIncluded: requiresScope ? revisionsIncluded : "",
        scopeSummary: requiresScope ? scopeSummary : "",
        deliverables: requiresScope ? deliverables : [],
        buyerRequirements: requiresScope ? buyerRequirements : "",
        supportPeriodDays: requiresScope ? supportPeriodDays : "",
        websitePages: isWebsite ? websitePages : "",
        websiteFeatures: isWebsite ? websiteFeatures : [],
        preorderReleaseDate: isPreorder ? preorderReleaseDate : "",
        files: isDigital ? files.map((file) => ({ fileId: file.fileId, title: file.title || file.fileName })) : [],
      },
    };

    const formData = new FormData();
    formData.set("payload", JSON.stringify(payload));
    // Outside a transition, the redirect after saving crashes the page.
    startTransition(() => formAction(formData));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {initial && (initial.status !== "DRAFT" || initial.reviewNotes) ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-white px-4 py-3 text-sm">
          <span className="text-ink-muted">Current status:</span>
          <StatusBadge kind="product" status={initial.status} />
          {initial.reviewNotes ? (
            <p className="w-full rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-xs leading-5 text-accent-dark">
              <strong className="font-semibold">Reviewer notes:</strong> {initial.reviewNotes}
            </p>
          ) : null}
          {initial.status === "APPROVED" ? (
            <p className="w-full text-xs leading-5 text-ink-muted">
              Saving changes here takes the product offline until an admin approves it again. Changing only the cover does not.
            </p>
          ) : null}
        </div>
      ) : null}

      {genericError ? (
        <div className="rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm font-medium text-danger" role="alert">
          {genericError}
        </div>
      ) : null}

      <SectionCard step="1" title="Basics" description="Buyers see the title and category first — make them specific and easy to scan.">
        <div>
          <label htmlFor="pf-title" className="em-label">
            Title<span className="ml-0.5 text-danger">*</span>
          </label>
          <input
            id="pf-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={120}
            placeholder="e.g. Complete Habesha Wedding Invitation Template Pack"
            className="em-input"
            aria-invalid={Boolean(errorFor("title"))}
          />
          <div className="flex items-center justify-between gap-2">
            <FieldError message={errorFor("title")} />
            <span className="em-field-hint ml-auto">{title.length}/120</span>
          </div>
        </div>

        <div>
          <label htmlFor="pf-short" className="em-label">
            Subtitle <span className="font-normal text-ink-faint">(shown under the title)</span>
          </label>
          <input
            id="pf-short"
            type="text"
            value={shortDescription}
            onChange={(event) => setShortDescription(event.target.value)}
            maxLength={280}
            placeholder="One clear sentence about what the buyer gets."
            className="em-input"
            aria-invalid={Boolean(errorFor("shortDescription"))}
          />
          <div className="flex items-center justify-between gap-2">
            <FieldError message={errorFor("shortDescription")} />
            <span className="em-field-hint ml-auto">{shortDescription.length}/280</span>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pf-category" className="em-label">
              Primary category<span className="ml-0.5 text-danger">*</span>
            </label>
            <select
              id="pf-category"
              value={categorySlug}
              onChange={(event) => setCategorySlug(event.target.value)}
              className="em-select"
              aria-invalid={Boolean(errorFor("categorySlug"))}
            >
              {PRIMARY_CATEGORIES.map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.name}
                </option>
              ))}
            </select>
            <FieldError message={errorFor("categorySlug")} />
          </div>
          <div>
            <span className="em-label">
              Product type<span className="ml-0.5 text-danger">*</span>
            </span>
            <div className="grid gap-2" role="radiogroup" aria-label="Product type">
              {PRODUCT_TYPES.map((option) => {
                const active = type === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setType(option.value)}
                    className={cn(
                      "focus-ring flex items-start gap-2.5 rounded-xl border px-3 py-2 text-left transition",
                      active ? "border-brand bg-brand-light/60" : "border-line bg-white hover:border-brand/40",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border",
                        active ? "border-brand bg-brand text-white" : "border-line bg-white",
                      )}
                      aria-hidden="true"
                    >
                      {active ? <IconCheck className="size-3" stroke={3} /> : null}
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-ink">{option.label}</span>
                      <span className="mt-0.5 block text-xs leading-4 text-ink-muted">{option.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <FieldError message={errorFor("type")} />
          </div>
        </div>

        <div>
          <label htmlFor="pf-description" className="em-label">
            Description<span className="ml-0.5 text-danger">*</span>
          </label>
          <textarea
            id="pf-description"
            rows={7}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={20000}
            placeholder="What is included, who it is for, what files or formats the buyer receives, and what is explicitly out of scope."
            className="em-textarea"
            aria-invalid={Boolean(errorFor("description"))}
          />
          <div className="flex items-center justify-between gap-2">
            <FieldError message={errorFor("description")} />
            <span className="em-field-hint ml-auto">At least 40 characters to submit for review.</span>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        step="2"
        title="Pricing"
        description="Buyer pays the listed price. Commission is deducted from your earnings at order time. Prices are VAT-inclusive."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pf-price" className="em-label">
              Price (ETB)<span className="ml-0.5 text-danger">*</span>
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-ink-faint">
                ETB
              </span>
              <input
                id="pf-price"
                type="number"
                inputMode="decimal"
                min={MARKETPLACE_RULES.pricing.minProductPriceEtb}
                max={MARKETPLACE_RULES.pricing.maxProductPriceEtb}
                step="0.01"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                placeholder="1200"
                className="em-input pl-12 tabular-nums"
                aria-invalid={Boolean(errorFor("price"))}
              />
            </div>
            <FieldError message={errorFor("price")} />
            <p className="em-field-hint">
              Min {MARKETPLACE_RULES.pricing.minProductPriceEtb} ETB · max{" "}
              {MARKETPLACE_RULES.pricing.maxProductPriceEtb.toLocaleString("en-US")} ETB.
            </p>
          </div>

          <div>
            <label htmlFor="pf-compare" className="em-label">
              Compare-at price <span className="font-normal text-ink-faint">(optional)</span>
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-ink-faint">
                ETB
              </span>
              <input
                id="pf-compare"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={compareAtPrice}
                onChange={(event) => setCompareAtPrice(event.target.value)}
                placeholder="e.g. 1800"
                className="em-input pl-12 tabular-nums"
                aria-invalid={Boolean(errorFor("compareAtPrice"))}
              />
            </div>
            <FieldError message={errorFor("compareAtPrice")} />
            <p className="em-field-hint">Shown struck through next to your price. Must be higher than the price.</p>
          </div>
        </div>

        <EarningsEstimator
          price={price}
          commissionRate={commissionRate}
          isNewSeller={isNewSeller}
          newSellerWindowEndsAt={newSellerWindowEndsAt}
        />
      </SectionCard>

      <SectionCard
        step="3"
        title="Media & files"
        description="The front cover is what buyers see first. Digital downloads also need at least one private file."
      >
        <div>
          <p className="em-label">
            Front cover<span className="ml-0.5 text-danger">*</span>
          </p>
          <CoverPicker url={cover} productId={initial?.id} onChange={setCover} disabled={pending} />
          <FieldError message={errorFor("imageUrls")} />
        </div>

        <div className="border-t border-line pt-4">
          <label htmlFor="pf-image-url" className="em-label">
            More pictures <span className="font-normal text-ink-faint">(optional)</span>
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <IconLink className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
              <input
                id="pf-image-url"
                type="url"
                value={imageInput}
                onChange={(event) => {
                  setImageInput(event.target.value);
                  if (imageError) setImageError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addImage();
                  }
                }}
                placeholder="https://…/preview.jpg"
                className="em-input pl-9"
              />
            </div>
            <Button type="button" variant="outline" onClick={addImage} disabled={imageUrls.length >= 5}>
              <IconPlus className="size-4" aria-hidden="true" />
              Add image
            </Button>
          </div>
          {imageError ? (
            <p className="em-field-error" role="alert">{imageError}</p>
          ) : (
            <p className="em-field-hint">Paste a link to a picture on another website. {imageUrls.length}/5 added.</p>
          )}

          {imageUrls.length > 0 ? (
            <ul className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {imageUrls.map((url, index) => (
                <li key={url} className="group relative overflow-hidden rounded-xl border border-line bg-surface-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`Preview ${index + 1}`} className="aspect-[16/10] w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setImageUrls((previous) => previous.filter((_, i) => i !== index))}
                    aria-label={`Remove image ${index + 1}`}
                    className="focus-ring absolute right-2 top-2 rounded-full bg-white/95 p-1.5 text-ink-muted shadow-sm transition hover:text-danger"
                  >
                    <IconTrash className="size-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        {isDigital ? (
          <div className="border-t border-line pt-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <IconFileText className="size-4 text-brand" aria-hidden="true" />
              Downloadable product files<span className="ml-0.5 text-danger">*</span>
            </p>
            <p className="mt-1 text-xs leading-5 text-ink-muted">
              Files are stored privately and unlocked for the buyer only after an admin confirms payment. Up to 20
              files, 200 MB each.
            </p>

            <div className="mt-3">
              <FileUploadField
                key={`product-file-${files.length}`}
                purpose="PRODUCT_FILE"
                label={false}
                disabled={pending || files.length >= 20}
                onChange={(uploaded) => {
                  if (!uploaded) return;
                  setFiles((previous) =>
                    previous.some((existing) => existing.fileId === uploaded.fileId)
                      ? previous
                      : [
                          ...previous,
                          {
                            fileId: uploaded.fileId,
                            title: uploaded.fileName.replace(/\.[^.]+$/, "").slice(0, 120) || "Download",
                            fileName: uploaded.fileName,
                            sizeBytes: uploaded.sizeBytes,
                          },
                        ],
                  );
                }}
              />
            </div>
            <FieldError message={errorFor("files")} />

            {files.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {files.map((file, index) => (
                  <li key={file.fileId} className="flex flex-col gap-2 rounded-xl border border-line bg-surface-muted/40 p-3 sm:flex-row sm:items-center">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand-dark">
                      <IconUpload className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <label htmlFor={`pf-file-title-${index}`} className="sr-only">
                        File title
                      </label>
                      <input
                        id={`pf-file-title-${index}`}
                        type="text"
                        value={file.title}
                        onChange={(event) =>
                          setFiles((previous) =>
                            previous.map((entry, entryIndex) =>
                              entryIndex === index ? { ...entry, title: event.target.value } : entry,
                            ),
                          )
                        }
                        maxLength={120}
                        placeholder="Title shown to the buyer"
                        className="em-input h-9 text-sm"
                      />
                      <p className="mt-1 truncate text-xs text-ink-muted">
                        {file.fileName} · {formatFileSize(file.sizeBytes)}
                        {index === 0 ? " · primary download" : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFiles((previous) => previous.filter((_, entryIndex) => entryIndex !== index))}
                      aria-label={`Remove ${file.fileName}`}
                      className="focus-ring self-start rounded-lg p-2 text-ink-muted transition hover:bg-danger-soft hover:text-danger sm:self-center"
                    >
                      <IconTrash className="size-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </SectionCard>

      {requiresScope ? (
        <SectionCard
          step="4"
          title="Fixed scope & delivery"
          description="Service, website and preorder packs are fixed-scope. Be precise so buyers know exactly what they are paying for."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pf-delivery-days" className="em-label">
                Delivery time (days)<span className="ml-0.5 text-danger">*</span>
              </label>
              <input
                id="pf-delivery-days"
                type="number"
                inputMode="numeric"
                min={1}
                max={180}
                step={1}
                value={deliveryDays}
                onChange={(event) => setDeliveryDays(event.target.value)}
                placeholder="e.g. 7"
                className="em-input tabular-nums"
                aria-invalid={Boolean(errorFor("deliveryDays"))}
              />
              <FieldError message={errorFor("deliveryDays")} />
            </div>

            {isService ? (
              <div>
                <label htmlFor="pf-revisions" className="em-label">
                  Revisions included<span className="ml-0.5 text-danger">*</span>
                </label>
                <input
                  id="pf-revisions"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={30}
                  step={1}
                  value={revisionsIncluded}
                  onChange={(event) => setRevisionsIncluded(event.target.value)}
                  placeholder="e.g. 2 (or 0 if none)"
                  className="em-input tabular-nums"
                  aria-invalid={Boolean(errorFor("revisionsIncluded"))}
                />
                <FieldError message={errorFor("revisionsIncluded")} />
              </div>
            ) : null}

            {isPreorder ? (
              <div>
                <label htmlFor="pf-preorder-date" className="em-label">
                  Release date<span className="ml-0.5 text-danger">*</span>
                </label>
                <input
                  id="pf-preorder-date"
                  type="date"
                  min={today || undefined}
                  value={preorderReleaseDate}
                  onChange={(event) => setPreorderReleaseDate(event.target.value)}
                  className="em-input"
                  aria-invalid={Boolean(errorFor("preorderReleaseDate"))}
                />
                <FieldError message={errorFor("preorderReleaseDate")} />
                <p className="em-field-hint">You must deliver the preorder on or before this date.</p>
              </div>
            ) : null}

            <div>
              <label htmlFor="pf-support" className="em-label">
                Support period (days) <span className="font-normal text-ink-faint">(optional)</span>
              </label>
              <input
                id="pf-support"
                type="number"
                inputMode="numeric"
                min={0}
                max={365}
                step={1}
                value={supportPeriodDays}
                onChange={(event) => setSupportPeriodDays(event.target.value)}
                placeholder="e.g. 14"
                className="em-input tabular-nums"
                aria-invalid={Boolean(errorFor("supportPeriodDays"))}
              />
              <FieldError message={errorFor("supportPeriodDays")} />
            </div>
          </div>

          <div>
            <label htmlFor="pf-scope-summary" className="em-label">
              Scope summary<span className="ml-0.5 text-danger">*</span>
            </label>
            <textarea
              id="pf-scope-summary"
              rows={4}
              value={scopeSummary}
              onChange={(event) => setScopeSummary(event.target.value)}
              maxLength={4000}
              placeholder="Exactly what is included — number of pages/items, formats, meetings, tools used — and what is not included."
              className="em-textarea"
              aria-invalid={Boolean(errorFor("scopeSummary"))}
            />
            <FieldError message={errorFor("scopeSummary")} />
            <p className="em-field-hint">At least 30 characters. Out-of-scope work needs a separate order.</p>
          </div>

          <ListEditor
            id="pf-deliverables"
            label="Deliverables"
            placeholder="e.g. A 5-page responsive website deployed to Vercel"
            hint="Press Enter or Add after each item. At least one deliverable is required to submit."
            items={deliverables}
            onChange={setDeliverables}
            error={errorFor("deliverables")}
            max={20}
            disabled={pending}
          />

          {isWebsite ? (
            <>
              <div>
                <label htmlFor="pf-website-pages" className="em-label">
                  Number of pages<span className="ml-0.5 text-danger">*</span>
                </label>
                <input
                  id="pf-website-pages"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={100}
                  step={1}
                  value={websitePages}
                  onChange={(event) => setWebsitePages(event.target.value)}
                  placeholder="e.g. 5"
                  className="em-input tabular-nums sm:max-w-xs"
                  aria-invalid={Boolean(errorFor("websitePages"))}
                />
                <FieldError message={errorFor("websitePages")} />
              </div>
              <ListEditor
                id="pf-website-features"
                label="Website features"
                placeholder="e.g. Mobile-responsive layout, contact form, WhatsApp button"
                hint="List each feature separately. At least one feature is required."
                items={websiteFeatures}
                onChange={setWebsiteFeatures}
                error={errorFor("websiteFeatures")}
                max={24}
                disabled={pending}
              />
            </>
          ) : null}

          <div>
            <label htmlFor="pf-buyer-requirements" className="em-label">
              What the buyer must provide <span className="font-normal text-ink-faint">(optional)</span>
            </label>
            <textarea
              id="pf-buyer-requirements"
              rows={3}
              value={buyerRequirements}
              onChange={(event) => setBuyerRequirements(event.target.value)}
              maxLength={3000}
              placeholder="e.g. Logo files, brand colours, text content and hosting account access."
              className="em-textarea"
              aria-invalid={Boolean(errorFor("buyerRequirements"))}
            />
            <FieldError message={errorFor("buyerRequirements")} />
          </div>
        </SectionCard>
      ) : null}

      <div className="em-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 text-xs leading-5 text-ink-muted">
          <IconInfoCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            {isEditing
              ? "Saving as draft keeps the listing private. Submitting for review sends it to an admin."
              : "Save a draft to keep working later, or submit for review when the listing is complete."}
          </span>
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="submit"
            variant="outline"
            disabled={pending}
            onClick={() => {
              intentRef.current = "draft";
            }}
          >
            {pending && intentRef.current === "draft" ? (
              <IconLoader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <IconDeviceFloppy className="size-4" aria-hidden="true" />
            )}
            Save draft
          </Button>
          <Button
            type="submit"
            disabled={pending}
            onClick={() => {
              intentRef.current = "submit";
            }}
          >
            {pending && intentRef.current === "submit" ? (
              <IconLoader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <IconSend className="size-4" aria-hidden="true" />
            )}
            {isEditing ? "Submit for review" : "Submit for review"}
          </Button>
        </div>
      </div>
    </form>
  );
}

export default ProductForm;
