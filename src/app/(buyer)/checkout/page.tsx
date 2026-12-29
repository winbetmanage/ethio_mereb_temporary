import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { IconArrowLeft, IconClock, IconFileText, IconLock } from "@tabler/icons-react";
import { ManualPaymentForm } from "@/components/buyer/ManualPaymentForm";
import { NoPaymentAccounts } from "@/components/buyer/NoPaymentAccounts";
import { Badge } from "@/components/ui/Badge";
import { requireRole } from "@/lib/auth/guards";
import { PRODUCT_TYPE_META } from "@/lib/utils/badges";
import { coverFit } from "@/lib/utils/cover";
import { cn } from "@/lib/utils/cn";
import { formatETB } from "@/lib/utils/money";
import { getBuyerProfile, getCartView } from "@/server/queries/buyer.queries";
import { getMarketplaceRules, listVisiblePaymentAccounts } from "@/server/services/settings.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Send your payment and place your order.",
};

export default async function CheckoutPage() {
  const session = await requireRole("BUYER", "/checkout");
  const [cart, accounts, profile, rules] = await Promise.all([
    getCartView(session.id),
    listVisiblePaymentAccounts(),
    getBuyerProfile(session.id),
    getMarketplaceRules(),
  ]);

  const availableItems = cart.items.filter((item) => item.available);
  const unavailableCount = cart.items.length - availableItems.length;

  if (availableItems.length === 0) {
    redirect("/cart");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Pay for your order
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-muted">
            Send the money, then tell us you paid.
          </p>
        </div>
        <Link
          href="/cart"
          className="focus-ring inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-brand-dark transition hover:gap-2"
        >
          <IconArrowLeft className="size-4" aria-hidden="true" />
          Back to cart
        </Link>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Payment form */}
        <section className="em-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-muted/40 px-5 py-4 sm:px-6">
            <div>
              <h3 className="text-base font-bold text-ink">Your payment</h3>
            </div>
            <Badge tone="brand">
              <IconLock className="size-3" aria-hidden="true" />
              Your money is safe
            </Badge>
          </div>
          <div className="p-5 sm:p-6">
            {accounts.length > 0 ? (
              <ManualPaymentForm
                mode="checkout"
                accounts={accounts}
                amount={cart.total}
                buyerPhone={profile?.phone}
                initialPayerName={profile?.name}
              />
            ) : (
              <NoPaymentAccounts />
            )}
          </div>
        </section>

        {/* Order summary */}
        <aside className="space-y-4 xl:sticky xl:top-20">
          <section className="em-card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4">
              <h3 className="text-sm font-bold text-ink">Your order</h3>
              <span className="text-xs text-ink-muted">
                {cart.itemCount} item{cart.itemCount === 1 ? "" : "s"}
              </span>
            </div>

            <ul className="max-h-80 divide-y divide-line overflow-y-auto">
              {availableItems.map((item) => {
                const typeMeta = PRODUCT_TYPE_META[item.type];
                return (
                  <li key={item.id} className="flex items-start gap-3 px-5 py-3.5">
                    <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-brand-light/50 text-brand-dark">
                      {item.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.imageUrl} alt="" className={cn("size-full", coverFit(item.imageUrl))} />
                      ) : (
                        <IconFileText className="size-4" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-semibold leading-5 text-ink">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-ink-faint">
                        {typeMeta.shortLabel} · {item.sellerName} · Qty {item.quantity}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-ink">
                      {formatETB(item.lineTotal)}
                    </span>
                  </li>
                );
              })}
            </ul>

            {unavailableCount > 0 ? (
              <p className="border-t border-line bg-accent-soft px-5 py-2.5 text-xs leading-5 text-accent-dark">
                {unavailableCount} unavailable item{unavailableCount === 1 ? " was" : "s were"} left out
                of this order.
              </p>
            ) : null}

            <div className="space-y-2.5 border-t border-line px-5 py-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-ink-muted">Subtotal</span>
                <span className="font-semibold tabular-nums text-ink">{formatETB(cart.subtotal)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-ink-muted">Extra fees</span>
                <span className="font-semibold text-brand-dark">None</span>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
                <span className="text-base font-bold text-ink">Total to send</span>
                <span className="text-xl font-extrabold tabular-nums text-brand-dark">
                  {formatETB(cart.total)}
                </span>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-brand/20 bg-brand-light/50 p-4 text-xs leading-5 text-brand-dark">
            <p className="flex items-center gap-1.5 font-semibold">
              <IconClock className="size-4" aria-hidden="true" />
              What happens after you place the order
            </p>
            <ul className="mt-2 space-y-1.5">
              <li>• We check your payment. Then your files open, or the seller starts work.</li>
              <li>
                • We hold your money until you confirm the order, or until{" "}
                {rules.escrow.holdText} after delivery.
              </li>
              <li>• If there is a problem with the payment, we tell you why and you can send it again.</li>
            </ul>
            <p className="mt-2.5 text-[11px] leading-5 text-brand-dark/80">
              Need help? Read the{" "}
              <Link href="/help#payments" className="font-semibold underline underline-offset-2">
                payment FAQ
              </Link>{" "}
              or{" "}
              <Link href="/contact" className="font-semibold underline underline-offset-2">
                contact support
              </Link>
              .
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
