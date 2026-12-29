import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { IconAlertCircle, IconArrowLeft } from "@tabler/icons-react";
import { ProductForm } from "@/components/seller/ProductForm";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { requireApprovedSeller } from "@/lib/auth/guards";
import { cn } from "@/lib/utils/cn";
import {
  getSellerProductForEdit,
  getSellerProfileSummary,
} from "@/server/queries/seller.queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Edit product",
  description: "Update your Ethiomereb listing details, files and pricing, then save or resubmit.",
};

interface EditSellerProductPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditSellerProductPage({ params }: EditSellerProductPageProps) {
  const session = await requireApprovedSeller();
  const { id } = await params;

  const [product, summary] = await Promise.all([
    getSellerProductForEdit(session.sellerId, id),
    getSellerProfileSummary(session.sellerId),
  ]);
  if (!summary) redirect("/");
  if (!product) notFound();

  const today = new Date().toISOString().slice(0, 10);
  const needsAttention =
    product.status === "CHANGES_REQUESTED" || product.status === "REJECTED";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href="/seller-dashboard/products"
            className="focus-ring inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-brand-dark transition hover:gap-2"
          >
            <IconArrowLeft className="size-4" aria-hidden="true" />
            Back to products
          </Link>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <p className="em-eyebrow">Edit listing</p>
            <StatusBadge kind="product" status={product.status} />
          </div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {product.title}
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">
            Save changes as a draft or resubmit for review. Edits to live products are re-checked by
            an admin before they go live again.
          </p>
        </div>
      </div>

      {needsAttention && product.reviewNotes ? (
        <div
          className={cn(
            "flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm",
            product.status === "REJECTED"
              ? "border-danger/25 bg-danger-soft text-danger"
              : "border-accent/30 bg-accent-soft text-accent-dark",
          )}
        >
          <IconAlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">
              {product.status === "REJECTED" ? "Rejected by reviewer" : "Changes requested by reviewer"}
            </p>
            <p className="mt-1 whitespace-pre-line text-xs leading-5">{product.reviewNotes}</p>
            <p className="mt-1 text-xs leading-5">
              Update the listing below and resubmit it for review.
            </p>
          </div>
        </div>
      ) : null}

      {product.status === "PENDING_REVIEW" ? (
        <div className="rounded-2xl border border-accent/30 bg-accent-soft px-4 py-3.5 text-sm text-accent-dark">
          <p className="font-bold">This product is waiting for admin review</p>
          <p className="mt-0.5 text-xs leading-5">
            You can keep editing and save — saving a pending product keeps it in the review queue
            with your latest changes.
          </p>
        </div>
      ) : null}

      <ProductForm
        initial={product}
        commissionRate={summary.commissionRate}
        isNewSeller={summary.isNewSeller}
        newSellerWindowEndsAt={summary.newSellerWindowEndsAt}
        today={today}
      />
    </div>
  );
}
