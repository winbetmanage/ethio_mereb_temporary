import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SellerApplicationForm } from "@/components/auth/SellerApplicationForm";
import { requireSeller } from "@/lib/auth/guards";
import { getSellerProfileSummary } from "@/server/queries/seller.queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Store details" };

export default async function SellerStorePage() {
  const session = await requireSeller();
  const store = await getSellerProfileSummary(session.sellerId);
  if (!store) redirect("/");

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Store details</h1>
        <p className="mt-1 text-[15px] text-ink-muted">What buyers see about you.</p>
      </div>
      <SellerApplicationForm
        mode="edit"
        nameLocked={store.status === "APPROVED"}
        submitLabel={store.status === "REJECTED" ? "Save and send for review" : "Save store details"}
        defaults={store}
      />
    </div>
  );
}
