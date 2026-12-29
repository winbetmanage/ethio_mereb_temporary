import type { Metadata } from "next";
import Link from "next/link";
import {
  IconArrowRight,
  IconCircleCheck,
  IconDownload,
  IconHeart,
  IconPackage,
  IconSearch,
  IconShoppingCart,
} from "@tabler/icons-react";
import { FileRow } from "@/components/buyer/FileRow";
import { OrderRow } from "@/components/buyer/OrderRow";
import { StatCard } from "@/components/dashboard/StatCard";
import { Button } from "@/components/ui/Button";
import { requireRole } from "@/lib/auth/guards";
import { NEEDS_BUYER_STATUSES } from "@/lib/utils/buyer-orders";
import { getBuyerContact, getBuyerDownloads, getBuyerNavCounts, getBuyerOrders } from "@/server/queries/buyer.queries";
import { releaseDueEscrows } from "@/server/services/escrow.service";
import { getMarketplaceRules } from "@/server/services/settings.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Home" };

const getFirstSteps = (paymentText: string) => [
  { title: "Choose", body: "Find something you like and add it to your cart." },
  { title: "Pay", body: `Pay with ${paymentText}, then give us the transaction ID or a screenshot.` },
  { title: "Get it", body: "Once we confirm your payment, your order shows here." },
];

function SectionHeading({ title, href, linkLabel }: { title: string; href?: string; linkLabel?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-lg font-bold text-ink">{title}</h2>
      {href ? (
        <Link href={href} className="focus-ring rounded-lg px-1 py-2 text-sm font-semibold text-brand-dark hover:underline">
          {linkLabel}
        </Link>
      ) : null}
    </div>
  );
}

export default async function BuyerHomePage() {
  const session = await requireRole("BUYER", "/account");
  await releaseDueEscrows({ buyerId: session.id });
  const [rules, contact, counts, todo, recent, files] = await Promise.all([
    getMarketplaceRules(),
    getBuyerContact(session.id),
    getBuyerNavCounts(session.id),
    getBuyerOrders(session.id, { statuses: NEEDS_BUYER_STATUSES, pageSize: 3 }),
    getBuyerOrders(session.id, { excludeStatuses: NEEDS_BUYER_STATUSES, pageSize: 3 }),
    getBuyerDownloads(session.id),
  ]);

  const orderTotal = todo.total + recent.total;
  const isNew = orderTotal === 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="min-w-0 break-words text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Hello, {session.name.split(" ")[0]}
        </h1>
        <Button href="/catalog" size="lg">
          <IconSearch className="size-5" aria-hidden="true" />
          Find products
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          label="My orders"
          value={String(orderTotal)}
          hint={todo.total > 0 ? `${todo.total} need${todo.total === 1 ? "s" : ""} you` : "See all your orders"}
          icon={IconPackage}
          tone="forest"
          href="/orders"
        />
        <StatCard
          label="My files"
          value={String(files.length)}
          hint="Download what you bought"
          icon={IconDownload}
          tone="sun"
          href="/downloads"
        />
        <StatCard
          label="Cart"
          value={String(counts.cartCount)}
          hint={counts.cartCount > 0 ? "Ready to pay" : "Nothing in it yet"}
          icon={IconShoppingCart}
          tone="green"
          href="/cart"
        />
        <StatCard
          label="Saved"
          value={String(counts.savedCount)}
          hint="Products you liked"
          icon={IconHeart}
          tone="soft"
          href="/wishlist"
        />
      </div>

      {todo.items.length > 0 ? (
        <section className="space-y-3">
          <SectionHeading
            title="Needs you now"
            href={todo.total > todo.items.length ? "/orders?show=todo" : undefined}
            linkLabel={`See all ${todo.total}`}
          />
          <ul className="space-y-3">
            {todo.items.map((order) => (
              <OrderRow key={order.id} order={order} contact={contact} />
            ))}
          </ul>
        </section>
      ) : counts.cartCount > 0 ? (
        <section className="em-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <p className="flex-1 text-base font-semibold text-ink">
            You have {counts.cartCount} item{counts.cartCount === 1 ? "" : "s"} in your cart.
          </p>
          <Button href="/cart">
            Go to cart
            <IconArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </section>
      ) : !isNew ? (
        <p className="flex items-center gap-2.5 rounded-2xl bg-brand-light px-5 py-4 text-[15px] font-medium text-brand-dark">
          <IconCircleCheck className="size-5 shrink-0" aria-hidden="true" />
          Nothing needs your attention right now.
        </p>
      ) : null}

      {isNew ? (
        <section className="em-card p-5 sm:p-6">
          <h2 className="text-lg font-bold text-ink">How to buy</h2>
          <ol className="mt-4 grid gap-5 md:grid-cols-3">
            {getFirstSteps(rules.payment.text).map((step, index) => (
              <li key={step.title} className="flex gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sun font-bold text-forest">
                  {index + 1}
                </span>
                <div>
                  <p className="text-base font-bold text-ink">{step.title}</p>
                  <p className="mt-0.5 text-sm leading-6 text-ink-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {files.length > 0 ? (
        <section className="space-y-3">
          <SectionHeading title="Your files" href="/downloads" linkLabel="See all files" />
          <ul className="space-y-3">
            {files.slice(0, 3).map((file) => (
              <FileRow key={`${file.orderItemId}-${file.fileId}`} file={file} />
            ))}
          </ul>
        </section>
      ) : null}

      {recent.items.length > 0 ? (
        <section className="space-y-3">
          <SectionHeading title={todo.items.length > 0 ? "Other orders" : "Latest orders"} href="/orders" linkLabel="See all orders" />
          <ul className="space-y-3">
            {recent.items.map((order) => (
              <OrderRow key={order.id} order={order} contact={contact} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
