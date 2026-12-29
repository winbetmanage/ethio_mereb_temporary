import Link from "next/link";
import { IconFileTypePdf } from "@tabler/icons-react";
import { OpeningMark } from "@/components/landing/OpeningMark";
import { COVERS } from "@/components/landing/SampleCovers";
import type { SampleBookData } from "@/components/landing/sampleBooks";
import { Shelf } from "@/components/landing/Shelf";
import { cn } from "@/lib/utils/cn";
import { formatETB } from "@/lib/utils/money";
import type { ProductCardData } from "@/types";

export { samplesToFill } from "@/components/landing/sampleBooks";

const COVER =
  "relative aspect-[3/4] overflow-hidden rounded-r-lg rounded-l-[3px] shadow-[0_1px_2px_rgb(4_56_39/0.2),0_14px_28px_-14px_rgb(4_56_39/0.45)]";
const COVER_LIFT = "transition-transform duration-200 group-hover:-translate-y-1";
const ITEM = "w-44 shrink-0 snap-start sm:w-56";
const BOOK_LINK = "focus-ring group block rounded-lg";
const BOOK_TITLE = "mt-4 line-clamp-2 text-balance text-lg font-bold leading-snug text-ink group-hover:text-brand-dark";

function SpineLine() {
  return <span className="absolute inset-y-0 left-2 w-0.5 bg-black/15" aria-hidden="true" />;
}

/** A real product shown as a book: its cover, then the title, price and store below. */
function ProductBook({ product }: { product: ProductCardData }) {
  return (
    <li className={ITEM}>
      <Link href={`/product/${product.slug}`} className={BOOK_LINK}>
        <div className={cn(COVER, COVER_LIFT, "bg-forest")}>
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.imageUrl} alt="" className="size-full object-cover" />
          ) : (
            <span className="flex size-full items-end p-5 pl-6 font-display text-xl font-extrabold leading-tight text-white">
              <span className="line-clamp-5">{product.title}</span>
            </span>
          )}
          <SpineLine />
          <OpeningMark />
        </div>
        <h3 className={BOOK_TITLE}>{product.title}</h3>
        <p className="mt-1 truncate text-[15px] leading-6 text-ink-muted">By {product.sellerName}</p>
        <p className="mt-2 text-base font-bold tabular-nums text-ink">{formatETB(product.price)}</p>
      </Link>
    </li>
  );
}

/** The drawn cover of a sample. */
export function SampleCover({ cover, className }: { cover: string; className?: string }) {
  return (
    <div className={cn(COVER, className)}>
      <svg viewBox="0 0 300 400" className="block size-full" aria-hidden="true">
        {COVERS[cover]}
      </svg>
      <SpineLine />
    </div>
  );
}

function SampleBook({ sample }: { sample: SampleBookData }) {
  return (
    <li className={ITEM}>
      <Link href={`/sample/${sample.cover}`} className={BOOK_LINK}>
        <SampleCover cover={sample.cover} className={COVER_LIFT} />
        <h3 className={BOOK_TITLE}>{sample.title}</h3>
        <p className="mt-1 text-[15px] leading-6 text-ink-muted">{sample.about}</p>
        <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-ink-muted">
          <IconFileTypePdf className="size-[18px]" aria-hidden="true" />
          Sample PDF
        </p>
      </Link>
    </li>
  );
}

/** A row of books: real products first, then samples. */
export function BookRow({
  label,
  products,
  samples,
}: {
  label: string;
  products: ProductCardData[];
  samples: SampleBookData[];
}) {
  return (
    <Shelf label={label}>
      {products.map((product) => (
        <ProductBook key={product.id} product={product} />
      ))}
      {samples.map((sample) => (
        <SampleBook key={sample.cover} sample={sample} />
      ))}
    </Shelf>
  );
}
