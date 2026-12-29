import Link from "next/link";
import { IconArrowRight, IconSearch } from "@tabler/icons-react";
import { EarningsCalculator } from "@/components/landing/EarningsCalculator";
import { EscrowWalkthrough } from "@/components/landing/EscrowWalkthrough";
import { HangingTags } from "@/components/landing/HangingTags";
import { MarketStreet } from "@/components/landing/MarketStreet";
import { Marketplace, type MarketplaceShelf } from "@/components/landing/Marketplace";
import { MotionProvider } from "@/components/landing/MotionProvider";
import { RibbonSweep } from "@/components/landing/RibbonSweep";
import { Tibeb } from "@/components/landing/Tibeb";
import { WovenBag } from "@/components/landing/WovenBag";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/shadcn/accordion";
import { Button } from "@/components/shadcn/button";
import { MARKETPLACE_RULES } from "@/config/marketplace";
import { cn } from "@/lib/utils/cn";
import { formatETB, mulMoney } from "@/lib/utils/money";
import {
  listCategories,
  listFeaturedProducts,
  listNewArrivals,
  listProducts,
  listProductsByType,
  listTopRatedProducts,
} from "@/server/queries/catalog.queries";
import { getMarketplaceRules, type MarketplaceRules } from "@/server/services/settings.service";

export const dynamic = "force-dynamic";

const BRAND = MARKETPLACE_RULES.brand;
const EXAMPLE_PRICE = 500;

/** The locked tagline, one sentence per line. */
const HEADLINE = BRAND.tagline.match(/[^.]+\./g)?.map((line) => line.trim()) ?? [BRAND.tagline];

const HERO_LINK =
  "inline-flex min-h-11 items-center rounded text-base font-semibold text-white underline decoration-sun decoration-2 underline-offset-[6px] hover:text-sun focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun";
const SECTION_TITLE = "text-balance font-display text-3xl font-extrabold leading-[1.1] tracking-[-0.02em] sm:text-[2.75rem]";

const getFaq = (RULES: MarketplaceRules): { question: string; answer: string }[] => [
  {
    question: "What does escrow mean here?",
    answer: `${RULES.brand.name} holds your payment after an admin confirms it. The seller is paid when you confirm delivery, or once ${RULES.escrow.holdText} pass after delivery without a dispute.`,
  },
  {
    question: "How do I pay?",
    answer: `Use ${RULES.payment.text}. Send the exact order total to the account shown at checkout, then give us your transaction ID or a screenshot.`,
  },
  {
    question: "Do buyers pay a fee?",
    answer: "No. You pay the listed price. The commission comes out of the seller's side.",
  },
  {
    question: "What if the product is not what was described?",
    answer:
      "Ask for a refund from your order page. The money is frozen straight away, and an admin reviews both sides before refunding you or paying the seller.",
  },
  {
    question: "What does it cost to sell?",
    answer: `Listing is free. Commission is ${RULES.commission.summary}.`,
  },
  {
    question: "Can I buy from outside Ethiopia?",
    answer: `Yes, as long as you can pay in birr with ${RULES.payment.text}. Most categories are delivered online, so distance does not matter.`,
  },
];

export default async function HomePage() {
  const RULES = await getMarketplaceRules();
  const FAQ = getFaq(RULES);
  const [categories, featured, newest, topRated, downloads, services, websites, preorders, diaspora] =
    await Promise.all([
      listCategories(),
      listFeaturedProducts(8),
      listNewArrivals(8),
      listTopRatedProducts(8),
      listProductsByType("DIGITAL_DOWNLOAD", 8),
      listProductsByType("SERVICE_PACK", 8),
      listProductsByType("WEBSITE_PACK", 8),
      listProductsByType("PREORDER", 8),
      listProducts({ diasporaOnly: true, sort: "popular", pageSize: 8 }),
    ]);

  const shelves: MarketplaceShelf[] = [
    { key: "featured", label: "Featured", href: "/catalog?sort=popular", products: featured },
    { key: "rated", label: "Top rated", href: "/catalog?sort=rating", products: topRated },
    { key: "downloads", label: "Downloads", href: "/catalog?type=DIGITAL_DOWNLOAD", products: downloads },
    { key: "services", label: "Service packs", href: "/catalog?type=SERVICE_PACK", products: services },
    { key: "websites", label: "Website packs", href: "/catalog?type=WEBSITE_PACK", products: websites },
    { key: "preorders", label: "Preorders", href: "/catalog?type=PREORDER", products: preorders },
    { key: "diaspora", label: "For the diaspora", href: "/diaspora", products: diaspora.items },
  ];

  return (
    <MotionProvider>
      {/* Hero */}
      <div className="overflow-hidden bg-forest text-white">
        <section className="em-page relative grid items-center gap-6 pb-10 pt-10 sm:pt-14 lg:grid-cols-[1.25fr_0.75fr] lg:gap-8 lg:pb-14">
          <div className="relative z-10 min-w-0">
            <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-[-0.025em] text-white sm:text-5xl xl:text-[3.5rem]">
              {HEADLINE.map((line, index) => (
                <span key={line} className={cn("block text-balance", index === 1 && "text-sun")}>
                  {line}{" "}
                </span>
              ))}
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-8 text-white/85">
              {RULES.brand.supportLine} Buy guides, templates and fixed-price services, and the seller is paid only
              after you have what you ordered.
            </p>
            <form action="/catalog" method="get" role="search" className="mt-8 flex max-w-xl items-center rounded-full bg-white p-1.5">
              <label htmlFor="hero-search" className="sr-only">
                Search products
              </label>
              <IconSearch className="ml-4 size-6 shrink-0 text-forest" aria-hidden="true" />
              <input
                id="hero-search"
                type="search"
                name="q"
                placeholder="What do you need?"
                className="h-12 min-w-0 flex-1 rounded-full bg-transparent px-3 text-lg text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
              />
              <Button type="submit" variant="default" className="h-12 px-6 text-base">
                Search
              </Button>
            </form>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-1">
              <Link href="/catalog" className={HERO_LINK}>
                Browse everything
              </Link>
              <Link href="/become-seller" className={HERO_LINK}>
                Start selling
              </Link>
            </div>
          </div>
          <WovenBag className="mx-auto h-auto w-full max-w-[300px] sm:max-w-[400px] lg:-mr-6 lg:max-w-[520px]" />
        </section>
        <HangingTags />
      </div>
      <Tibeb />

      <Marketplace newest={newest} shelves={shelves} />

      {/* Categories */}
      {categories.length > 0 ? (
        <section
          id="categories"
          aria-labelledby="categories-title"
          className="-scroll-mt-8 border-t border-line bg-white"
        >
          <div className="em-page py-16 sm:py-24">
            <h2 id="categories-title" className={cn(SECTION_TITLE, "max-w-2xl text-forest")}>
              Walk down the market street
            </h2>
            <p className="mt-4 max-w-xl text-[17px] leading-8 text-ink-muted">
              Find your category: every stall sells something different.
            </p>
            <div className="-mx-2 mt-10 sm:mx-0 sm:mt-14">
              <MarketStreet categories={categories} />
            </div>
          </div>
        </section>
      ) : null}

      {/* Escrow */}
      <section id="how-it-works" aria-labelledby="escrow-title" className="-scroll-mt-8 bg-white">
        <div className="em-page grid gap-10 py-16 sm:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div className="lg:pt-6">
            <p lang="am" className="mb-6 font-ethiopic text-7xl font-extrabold leading-none text-danger sm:text-8xl">
              መረብ
            </p>
            <h2 id="escrow-title" className={cn(SECTION_TITLE, "text-ink")}>
              See where your money is at every step
            </h2>
            <p className="mt-4 max-w-prose text-[17px] leading-8 text-ink">
              Mereb means net. Ours holds your payment between you and the seller until the order is complete.
            </p>
            <Button asChild variant="link" size="link" className="mt-3">
              <Link href="/help#escrow">
                Read the escrow rules
                <IconArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
          <EscrowWalkthrough
            examplePrice={formatETB(EXAMPLE_PRICE)}
            sellerReceives={formatETB(mulMoney(EXAMPLE_PRICE, 1 - RULES.commission.standardRate))}
            holdText={RULES.escrow.holdText}
            paymentText={RULES.payment.text}
          />
        </div>
      </section>

      {/* Selling */}
      <section id="sell" aria-labelledby="sell-title" className="-scroll-mt-8 bg-sun">
        <div className="em-page grid items-center gap-10 py-16 sm:py-24 lg:grid-cols-2 lg:gap-16">
          <div>
            <h2 id="sell-title" className={cn(SECTION_TITLE, "text-forest")}>
              Know what you earn before you list
            </h2>
            <p className="mt-4 max-w-prose text-[17px] leading-8 text-forest">
              Listing is free. Our commission on each sale is {RULES.commission.summary}.
              Payouts run weekly once you have {formatETB(RULES.payouts.minAmountEtb)} to collect.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="bg-forest hover:bg-brand-dark">
                <Link href="/become-seller">
                  Apply to sell
                  <IconArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-forest bg-transparent text-forest hover:bg-white">
                <Link href="/seller-guide">Read the seller guide</Link>
              </Button>
            </div>
          </div>
          <EarningsCalculator
            newSellerRate={RULES.commission.newSellerRate}
            standardRate={RULES.commission.standardRate}
            newSellerDays={RULES.commission.newSellerWindowDays}
            minPrice={RULES.pricing.minProductPriceEtb}
          />
        </div>
      </section>

      {/* Questions */}
      <Tibeb />
      <section aria-labelledby="faq-title" className="bg-white">
        <div className="em-page grid gap-8 py-16 sm:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <h2 id="faq-title" className={cn(SECTION_TITLE, "text-ink")}>
              Questions before you start
            </h2>
            <Button asChild variant="link" size="link" className="mt-3">
              <Link href="/help">
                Visit the help center
                <IconArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
          <Accordion type="single" collapsible defaultValue="faq-0" className="border-t border-border">
            {FAQ.map((item, index) => (
              <AccordionItem key={item.question} value={`faq-${index}`}>
                <AccordionTrigger>{item.question}</AccordionTrigger>
                <AccordionContent>{item.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* Closing */}
      <section aria-labelledby="closing-title" className="relative -mb-16 overflow-hidden bg-forest">
        <RibbonSweep className="pointer-events-none absolute -bottom-28 -right-24 hidden w-[560px] lg:block" />
        <div className="em-page relative py-16 sm:py-20">
          <h2 id="closing-title" className={cn(SECTION_TITLE, "max-w-2xl text-white")}>
            Buy safely. Sell fairly.
          </h2>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Button asChild variant="sun" size="lg">
              <Link href="/register">Create a free account</Link>
            </Button>
            <Button asChild variant="outlineLight" size="lg">
              <Link href="/catalog">Browse the catalog</Link>
            </Button>
          </div>
        </div>
      </section>
    </MotionProvider>
  );
}
