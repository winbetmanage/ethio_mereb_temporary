import type { Metadata } from "next";
import Link from "next/link";
import {
  IconArrowLeft,
  IconArrowRight,
  IconLock,
  IconShieldCheck,
  IconShoppingCart,
  IconTruckDelivery,
  IconWallet,
} from "@tabler/icons-react";
import { ClearCartButton } from "@/components/buyer/CartItemRow";
import { CartItemRow } from "@/components/buyer/CartItemRow";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/Button";
import { requireRole } from "@/lib/auth/guards";
import { formatETB } from "@/lib/utils/money";
import { getCartView } from "@/server/queries/buyer.queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cart",
  description: "Review the items in your Ethiomereb cart before checkout.",
};

export default async function CartPage() {
  const session = await requireRole("BUYER", "/cart");
  const cart = await getCartView(session.id);

  const availableItems = cart.items.filter((item) => item.available);
  const unavailableItems = cart.items.filter((item) => !item.available);
  const hasAvailable = availableItems.length > 0;

  if (cart.items.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Cart</h1>
        </div>
        <EmptyState
          icon={IconShoppingCart}
          title="Your cart is empty"
          description="Add something you like and it will show here."
          action={
            <Button href="/catalog" size="lg">
              Find products
              <IconArrowRight className="size-4" aria-hidden="true" />
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Cart</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {cart.itemCount} item{cart.itemCount === 1 ? "" : "s"} ready for checkout
            {unavailableItems.length > 0
              ? ` · ${unavailableItems.length} unavailable item${unavailableItems.length === 1 ? "" : "s"} won't be ordered`
              : ""}
          </p>
        </div>
        <Link
          href="/catalog"
          className="focus-ring inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-brand-dark transition hover:gap-2"
        >
          <IconArrowLeft className="size-4" aria-hidden="true" />
          Continue shopping
        </Link>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Items */}
        <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3.5 sm:px-5">
            <h3 className="text-sm font-bold text-ink">
              Items in your cart{" "}
              <span className="ml-0.5 font-normal text-ink-faint">({cart.items.length})</span>
            </h3>
            <ClearCartButton />
          </div>

          {unavailableItems.length > 0 ? (
            <div className="border-b border-accent/30 bg-accent-soft px-4 py-3 text-xs leading-5 text-accent-dark sm:px-5">
              <strong className="font-semibold">Some items are no longer available.</strong> They were
              unpublished or their seller is unavailable, so they are excluded from your total. Remove
              them to keep your cart tidy.
            </div>
          ) : null}

          <ul className="divide-y divide-line">
            {cart.items.map((item) => (
              <CartItemRow key={item.id} item={item} />
            ))}
          </ul>
        </section>

        {/* Summary */}
        <aside className="space-y-4 xl:sticky xl:top-20">
          <section className="em-card overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <h3 className="text-sm font-bold text-ink">Order summary</h3>
            </div>
            <div className="space-y-3 px-5 py-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-ink-muted">
                  Subtotal{availableItems.length > 0 ? ` (${cart.itemCount} item${cart.itemCount === 1 ? "" : "s"})` : ""}
                </span>
                <span className="font-semibold tabular-nums text-ink">{formatETB(cart.subtotal)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-ink-muted">Extra fees</span>
                <span className="font-semibold text-brand-dark">None</span>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
                <span className="text-base font-bold text-ink">Total</span>
                <span className="text-xl font-extrabold tabular-nums text-ink">
                  {formatETB(cart.total)}
                </span>
              </div>
              {hasAvailable ? (
                <Button href="/checkout" size="lg" fullWidth>
                  Continue to payment
                  <IconArrowRight className="size-4" aria-hidden="true" />
                </Button>
              ) : (
                <>
                  <Button type="button" size="lg" fullWidth disabled>
                    Continue to payment
                  </Button>
                  <p className="text-center text-xs text-danger">
                    Remove unavailable items or add an available product to continue.
                  </p>
                </>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-brand/20 bg-brand-light/50 p-4 text-xs leading-5 text-brand-dark">
            <p className="flex items-center gap-1.5 font-semibold">
              <IconShieldCheck className="size-4" aria-hidden="true" />
              Your money is safe
            </p>
            <ul className="mt-2 space-y-1.5">
              <li className="flex items-start gap-2">
                <IconWallet className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                Pay, then give us the transaction ID or a screenshot.
              </li>
              <li className="flex items-start gap-2">
                <IconLock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                We hold your money until you say you received your order.
              </li>
              <li className="flex items-start gap-2">
                <IconTruckDelivery className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                Digital files open as soon as we confirm your payment.
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
