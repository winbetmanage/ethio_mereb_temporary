import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { IconArrowLeft } from "@tabler/icons-react";
import { ProductForm } from "@/components/seller/ProductForm";
import { requireApprovedSeller } from "@/lib/auth/guards";
import { getSellerProfileSummary } from "@/server/queries/seller.queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Add product",
  description: "Create a new Ethiomereb listing. Save as a draft or submit it for admin review.",
};

export default async function NewSellerProductPage() {
  const session = await requireApprovedSeller();
  const summary = await getSellerProfileSummary(session.sellerId);
  if (!summary) redirect("/");

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/seller-dashboard/products"
          className="focus-ring inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-brand-dark transition hover:gap-2"
        >
          <IconArrowLeft className="size-4" aria-hidden="true" />
          Back to products
        </Link>
        <p className="em-eyebrow mt-4">New listing</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Add a product
        </h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">
          Describe exactly what buyers get. New and edited listings are reviewed by an admin before
          they go live in the catalog. Listing is free — you only pay commission when a sale is
          released from escrow.
        </p>
      </div>

      <ProductForm
        commissionRate={summary.commissionRate}
        isNewSeller={summary.isNewSeller}
        newSellerWindowEndsAt={summary.newSellerWindowEndsAt}
        today={today}
      />
    </div>
  );
}
