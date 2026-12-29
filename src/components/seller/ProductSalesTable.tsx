import { IconStar } from "@tabler/icons-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatETB } from "@/lib/utils/money";
import type { SellerAnalyticsData } from "@/types";

/** Sales per product: a table on wide screens, a list on phones. */
export function ProductSalesTable({ products }: { products: SellerAnalyticsData["products"] }) {
  const rating = (product: SellerAnalyticsData["products"][number]) =>
    product.ratingCount > 0 ? (
      <span className="inline-flex items-center gap-1">
        <IconStar className="size-3.5 fill-accent text-accent" aria-hidden="true" />
        {product.ratingAvg.toFixed(1)} ({product.ratingCount})
      </span>
    ) : (
      "No reviews"
    );

  return (
    <>
      <ul className="divide-y divide-line md:hidden">
        {products.map((product) => (
          <li key={product.id} className="py-4 first:pt-0 last:pb-0">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 break-words text-[15px] font-semibold text-ink">{product.title}</p>
              <p className="shrink-0 text-[15px] font-bold tabular-nums text-ink">{formatETB(product.sales)}</p>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
              <span className="tabular-nums">{product.units} sold</span>
              <span className="tabular-nums">You earn {formatETB(product.earnings)}</span>
              <span>{rating(product)}</span>
            </p>
            <div className="mt-2">
              <StatusBadge kind="product" status={product.status} />
            </div>
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-left text-[15px] md:table">
        <thead>
          <tr className="border-b border-line text-sm text-ink-muted">
            <th scope="col" className="pb-3 pr-4 font-medium">Product</th>
            <th scope="col" className="pb-3 pr-4 font-medium">Status</th>
            <th scope="col" className="pb-3 pr-4 text-right font-medium">Sold</th>
            <th scope="col" className="pb-3 pr-4 text-right font-medium">Sales</th>
            <th scope="col" className="pb-3 pr-4 text-right font-medium">You earn</th>
            <th scope="col" className="pb-3 text-right font-medium">Rating</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {products.map((product) => (
            <tr key={product.id}>
              <th scope="row" className="max-w-xs break-words py-3.5 pr-4 font-semibold text-ink">{product.title}</th>
              <td className="py-3.5 pr-4"><StatusBadge kind="product" status={product.status} /></td>
              <td className="py-3.5 pr-4 text-right tabular-nums text-ink">{product.units}</td>
              <td className="py-3.5 pr-4 text-right font-semibold tabular-nums text-ink">{formatETB(product.sales)}</td>
              <td className="py-3.5 pr-4 text-right tabular-nums text-ink">{formatETB(product.earnings)}</td>
              <td className="whitespace-nowrap py-3.5 text-right text-sm text-ink-muted">{rating(product)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
