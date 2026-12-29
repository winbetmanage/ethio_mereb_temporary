import Link from "next/link";
import { IconArrowRight } from "@tabler/icons-react";
import { Button } from "@/components/shadcn/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/shadcn/tabs";
import { BookRow, samplesToFill } from "@/components/landing/Books";
import { Shelf } from "@/components/landing/Shelf";
import { ProductCard } from "@/components/storefront/ProductCard";
import type { ProductCardData } from "@/types";

export interface MarketplaceShelf {
  key: string;
  label: string;
  href: string;
  products: ProductCardData[];
}

const TITLE =
  "text-balance font-display text-3xl font-extrabold leading-[1.1] tracking-[-0.02em] text-ink sm:text-[2.75rem]";

/**
 * One row with the newest real products first and samples after them. Once the
 * shop is full enough to need no samples, tabs with every kind of product follow.
 */
export function Marketplace({ newest, shelves }: { newest: ProductCardData[]; shelves: MarketplaceShelf[] }) {
  const samples = samplesToFill(newest.length);
  const stocked = samples.length === 0 ? shelves.filter((shelf) => shelf.products.length > 0) : [];
  const first = stocked[0];

  return (
    <>
      <section aria-labelledby="marketplace-title" className="em-page py-16 sm:py-24">
        <h2 id="marketplace-title" className={TITLE}>
          PDFs worth keeping
        </h2>
        <p className="mt-4 max-w-xl text-[17px] leading-8 text-ink-muted">
          {newest.length === 0
            ? "These are samples of what sellers can publish here. The first real products are on their way."
            : samples.length > 0
              ? "New from our sellers, with a few samples of what else can be published here."
              : "New from our sellers."}
        </p>
        <div className="mt-8">
          <BookRow label="PDFs" products={newest} samples={samples} />
        </div>
        {newest.length > 0 ? (
          <Button asChild variant="outline" className="mt-8">
            <Link href="/catalog?sort=newest">
              See all products
              <IconArrowRight aria-hidden="true" />
            </Link>
          </Button>
        ) : null}
      </section>

      {first ? (
        <section aria-labelledby="groups-title" className="em-page pb-16 sm:pb-24">
          <h2 id="groups-title" className={TITLE}>
            More on the marketplace
          </h2>
          <Tabs defaultValue={first.key} className="mt-6">
            <div className="scrollbar-none -mx-4 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-1">
              <TabsList aria-label="Product groups">
                {stocked.map((shelf) => (
                  <TabsTrigger key={shelf.key} value={shelf.key}>
                    {shelf.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            {stocked.map((shelf) => (
              <TabsContent key={shelf.key} value={shelf.key} className="mt-6">
                <Shelf label={`${shelf.label} products`}>
                  {shelf.products.map((product) => (
                    <li key={product.id} className="w-64 shrink-0 snap-start sm:w-72">
                      <ProductCard product={product} className="h-full" />
                    </li>
                  ))}
                </Shelf>
                <Button asChild variant="outline" className="mt-8">
                  <Link href={shelf.href}>
                    See more
                    <IconArrowRight aria-hidden="true" />
                  </Link>
                </Button>
              </TabsContent>
            ))}
          </Tabs>
        </section>
      ) : null}
    </>
  );
}
