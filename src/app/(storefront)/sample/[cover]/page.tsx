import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IconArrowRight, IconCheck, IconChevronRight, IconFileTypePdf } from "@tabler/icons-react";
import { BookRow, SampleCover, samplesToFill } from "@/components/landing/Books";
import { SAMPLES } from "@/components/landing/sampleBooks";
import { Button } from "@/components/shadcn/button";
import { listProductsByType } from "@/server/queries/catalog.queries";

export const dynamic = "force-dynamic";

interface SamplePageProps {
  params: Promise<{ cover: string }>;
}

const findSample = (cover: string) => SAMPLES.find((sample) => sample.cover === cover);

export async function generateMetadata({ params }: SamplePageProps): Promise<Metadata> {
  const sample = findSample((await params).cover);
  return { title: sample ? `${sample.title} (sample)` : "Not found", robots: { index: false } };
}

/** Detail page of a sample book. It says clearly that there is nothing to buy. */
export default async function SamplePage({ params }: SamplePageProps) {
  const sample = findSample((await params).cover);
  if (!sample) notFound();
  const products = await listProductsByType("DIGITAL_DOWNLOAD", 8);

  return (
    <div className="em-page py-6 sm:py-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
        <Link href="/" className="hover:text-brand-dark">
          Home
        </Link>
        <IconChevronRight className="size-3.5" aria-hidden="true" />
        <span className="font-medium text-ink">{sample.title}</span>
      </nav>

      <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,20rem)_1fr] md:gap-12">
        <SampleCover cover={sample.cover} className="mx-auto w-full max-w-[16rem] md:max-w-none" />
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-ink-muted">
            <IconFileTypePdf className="size-5" aria-hidden="true" />
            Sample PDF
          </p>
          <h1 className="mt-2 text-balance font-display text-3xl font-extrabold leading-tight tracking-[-0.02em] text-ink sm:text-4xl">
            {sample.title}
          </h1>
          <p className="mt-2 text-lg text-ink-muted">{sample.about}</p>
          <p className="mt-6 max-w-prose text-[17px] leading-8 text-ink">{sample.description}</p>

          <h2 className="mt-6 text-lg font-bold text-ink">What a book like this can have inside</h2>
          <ul className="mt-3 space-y-2">
            {sample.inside.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-base leading-7 text-ink">
                <IconCheck className="mt-1 size-5 shrink-0 text-brand-dark" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>

          <div className="mt-8 max-w-prose rounded-2xl border border-line bg-surface-muted p-5">
            <p className="font-bold text-ink">This one is not for sale</p>
            <p className="mt-1 text-[15px] leading-7 text-ink-muted">
              It is an example of what sellers can publish on Ethiomereb.
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <Button asChild>
                <Link href="/catalog?type=DIGITAL_DOWNLOAD">
                  See books you can buy
                  <IconArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/become-seller">Sell your own</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      <section aria-labelledby="other-title" className="mt-14">
        <h2 id="other-title" className="em-section-title mb-5">
          Other books
        </h2>
        <BookRow label="Other books" products={products} samples={samplesToFill(products.length, sample.cover)} />
      </section>
    </div>
  );
}
