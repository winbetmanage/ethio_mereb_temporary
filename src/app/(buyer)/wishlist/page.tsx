import type { Metadata } from "next";
import { IconArrowRight, IconHeart } from "@tabler/icons-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { ProductCard } from "@/components/storefront/ProductCard";
import { WishlistButton } from "@/components/storefront/WishlistButton";
import { Button } from "@/components/ui/Button";
import { requireRole } from "@/lib/auth/guards";
import { getWishlistItems } from "@/server/queries/buyer.queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Saved",
  description: "Products you saved for later on Ethiomereb.",
};

export default async function WishlistPage() {
  const session = await requireRole("BUYER", "/wishlist");
  const items = await getWishlistItems(session.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Saved
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {items.length === 0
              ? "Save products you're interested in and find them here."
              : `${items.length} saved product${items.length === 1 ? "" : "s"} — ready when you are.`}
          </p>
        </div>
        {items.length > 0 ? (
          <Button href="/catalog" variant="outline" size="sm">
            Browse more products
          </Button>
        ) : null}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={IconHeart}
          title="No saved products yet"
          description="Tap the heart on any listing to save it here. Only you can see it."
          action={
            <Button href="/catalog" size="lg">
              Find products
              <IconArrowRight className="size-4" aria-hidden="true" />
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <div key={item.id} className="relative">
              <ProductCard product={item.product} className="h-full" />
              <WishlistButton
                productId={item.product.id}
                initialSaved
                redirectTo="/wishlist"
                variant="icon"
                className="absolute right-3 top-3 z-10 rounded-xl shadow-sm"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
