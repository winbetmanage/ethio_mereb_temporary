"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { IconCheck, IconLoader2, IconShoppingCart } from "@tabler/icons-react";
import { addToCartAction } from "@/actions/cart.actions";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/Button";
import { useToastAction } from "@/lib/hooks/useToastAction";
import { cn } from "@/lib/utils/cn";
import { MARKETPLACE_RULES } from "@/config/marketplace";
import type { ProductType } from "@/types";

export interface AddToCartButtonProps {
  productId: string;
  productType: ProductType;
  /** Where to send anonymous visitors back after login. */
  redirectTo?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  label?: string;
  /** Also show "Buy now", which goes straight to paying. */
  buyNow?: boolean;
  className?: string;
}

/**
 * Add-to-cart form. Digital downloads are always quantity 1; service / website
 * / preorder packs allow up to MARKETPLACE_RULES.pricing.maxQuantityPerItem.
 */
export function AddToCartButton({
  productId,
  productType,
  redirectTo,
  variant = "primary",
  size = "md",
  fullWidth = false,
  label = "Add to cart",
  buyNow = false,
  className,
}: AddToCartButtonProps) {
  const router = useRouter();
  const [state, formAction, pending] = useToastAction(addToCartAction);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const isDigital = productType === "DIGITAL_DOWNLOAD";
  const maxQuantity = isDigital ? 1 : MARKETPLACE_RULES.pricing.maxQuantityPerItem;

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      setAdded(true);
      router.refresh();
      const timer = window.setTimeout(() => setAdded(false), 2500);
      return () => window.clearTimeout(timer);
    }
  }, [state, router]);

  return (
    <form action={formAction} className={cn("space-y-2.5", className)}>
      <input type="hidden" name="productId" value={productId} />
      {redirectTo ? <input type="hidden" name="redirectTo" value={redirectTo} /> : null}
      <input type="hidden" name="quantity" value={quantity} />

      {!isDigital ? (
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-ink">Quantity</span>
          <div className="inline-flex items-center rounded-xl border border-line bg-white">
            <button
              type="button"
              onClick={() => setQuantity((value) => Math.max(1, value - 1))}
              disabled={quantity <= 1 || pending}
              aria-label="Decrease quantity"
              className="focus-ring flex size-10 items-center justify-center rounded-l-xl text-lg text-ink-muted transition hover:bg-surface-muted disabled:opacity-40"
            >
              −
            </button>
            <span className="w-8 text-center text-sm font-semibold tabular-nums" aria-live="polite">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((value) => Math.min(maxQuantity, value + 1))}
              disabled={quantity >= maxQuantity || pending}
              aria-label="Increase quantity"
              className="focus-ring flex size-10 items-center justify-center rounded-r-xl text-lg text-ink-muted transition hover:bg-surface-muted disabled:opacity-40"
            >
              +
            </button>
          </div>
          <span className="text-xs text-ink-muted">Max {maxQuantity} per order</span>
        </div>
      ) : null}

      {buyNow ? (
        <Button type="submit" name="intent" value="buy" size={size} fullWidth={fullWidth} disabled={pending}>
          {pending ? <IconLoader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          Buy now
        </Button>
      ) : null}
      <Button type="submit" variant={variant} size={size} fullWidth={fullWidth} disabled={pending}>
        {pending ? (
          <IconLoader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : added ? (
          <IconCheck className="size-4" aria-hidden="true" />
        ) : (
          <IconShoppingCart className="size-4" aria-hidden="true" />
        )}
        {pending ? "Adding…" : added ? "Added to cart" : label}
      </Button>
    </form>
  );
}

export default AddToCartButton;
