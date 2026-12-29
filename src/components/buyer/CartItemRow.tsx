"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  IconAlertTriangle,
  IconFileText,
  IconLoader2,
  IconMinus,
  IconPlus,
  IconShoppingCart,
  IconTrash,
} from "@tabler/icons-react";
import {
  clearCartAction,
  removeCartItemAction,
  updateCartItemAction,
} from "@/actions/cart.actions";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToastAction } from "@/lib/hooks/useToastAction";
import { PRODUCT_TYPE_META } from "@/lib/utils/badges";
import { coverFit } from "@/lib/utils/cover";
import { cn } from "@/lib/utils/cn";
import { formatETB, toDecimal, toMoneyString } from "@/lib/utils/money";
import type { CartItemData } from "@/types";

export interface CartItemRowProps {
  item: CartItemData;
}

/**
 * One cart line: product preview, quantity stepper (service packs only) and
 * remove button. Quantity changes are submitted through updateCartItemAction.
 */
export function CartItemRow({ item }: CartItemRowProps) {
  const [updateState, updateFormAction, updatePending] = useToastAction(updateCartItemAction);
  const [removeState, removeFormAction, removePending] = useToastAction(removeCartItemAction);
  const [quantity, setQuantity] = useState(item.quantity);

  const typeMeta = PRODUCT_TYPE_META[item.type];
  const isDigital = item.type === "DIGITAL_DOWNLOAD";
  const canChangeQuantity = item.available && !isDigital && item.maxQuantity > 1;
  const dirty = quantity !== item.quantity;
  const pending = updatePending || removePending;
  const lineTotal = toMoneyString(toDecimal(item.price).times(item.available ? quantity : item.quantity));

  const clamp = (value: number) => Math.min(item.maxQuantity, Math.max(1, value));

  return (
    <li
      className={cn(
        "p-4 sm:p-5",
        !item.available && "bg-surface-muted/40",
      )}
    >
      <div className="flex gap-4">
        {/* Thumbnail */}
        <Link
          href={`/product/${item.slug}`}
          className="focus-ring relative hidden h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-line bg-brand-light/50 sm:block"
          aria-label={item.title}
        >
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.imageUrl} alt={item.title} className={cn("size-full", coverFit(item.imageUrl))} />
          ) : (
            <span className="flex size-full items-center justify-center text-brand-dark">
              <IconFileText className="size-5" aria-hidden="true" />
            </span>
          )}
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={typeMeta.tone}>{typeMeta.label}</Badge>
            {!item.available ? (
              <Badge tone="danger">
                <IconAlertTriangle className="size-3" aria-hidden="true" />
                Unavailable
              </Badge>
            ) : null}
          </div>

          <Link
            href={`/product/${item.slug}`}
            className="focus-ring mt-1.5 block rounded text-sm font-bold leading-5 text-ink hover:text-brand-dark sm:text-base"
          >
            {item.title}
          </Link>
          <p className="mt-0.5 text-xs text-ink-muted">
            Sold by {item.sellerName} · {formatETB(item.price)} each
          </p>

          {!item.available ? (
            <p className="mt-2 text-xs leading-5 text-danger">
              This listing was unpublished or the seller is unavailable. Remove it to continue with
              the rest of your cart.
            </p>
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2.5">
              {canChangeQuantity ? (
                <form action={updateFormAction} className="flex items-center gap-2">
                  <input type="hidden" name="cartItemId" value={item.id} />
                  <input type="hidden" name="quantity" value={quantity} />
                  <div className="inline-flex items-center rounded-xl border border-line bg-white">
                    <button
                      type="button"
                      onClick={() => setQuantity((value) => clamp(value - 1))}
                      disabled={pending || quantity <= 1}
                      aria-label={`Decrease quantity of ${item.title}`}
                      className="focus-ring flex size-9 items-center justify-center rounded-l-xl text-ink-muted transition hover:bg-surface-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <IconMinus className="size-3.5" aria-hidden="true" />
                    </button>
                    <span
                      className="flex h-9 w-10 items-center justify-center border-x border-line text-sm font-semibold tabular-nums text-ink"
                      aria-live="polite"
                    >
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((value) => clamp(value + 1))}
                      disabled={pending || quantity >= item.maxQuantity}
                      aria-label={`Increase quantity of ${item.title}`}
                      className="focus-ring flex size-9 items-center justify-center rounded-r-xl text-ink-muted transition hover:bg-surface-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <IconPlus className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  {dirty ? (
                    <Button type="submit" size="sm" disabled={pending}>
                      {updatePending ? (
                        <IconLoader2 className="size-3.5 animate-spin" aria-hidden="true" />
                      ) : null}
                      Update
                    </Button>
                  ) : null}
                </form>
              ) : (
                <span className="text-xs text-ink-muted">
                  Quantity: <span className="font-semibold tabular-nums text-ink">{item.quantity}</span>
                  {isDigital ? " (digital downloads are one per order)" : ""}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Line total + remove */}
        <div className="flex shrink-0 flex-col items-end justify-between gap-3">
          <div className="text-right">
            <p
              className={cn(
                "text-sm font-extrabold tabular-nums sm:text-base",
                item.available ? "text-ink" : "text-ink-faint line-through",
              )}
            >
              {formatETB(lineTotal)}
            </p>
            {item.quantity > 1 && item.available ? (
              <p className="mt-0.5 text-[11px] text-ink-faint">{formatETB(item.price)} each</p>
            ) : null}
          </div>

          <form action={removeFormAction}>
            <input type="hidden" name="cartItemId" value={item.id} />
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              disabled={pending}
              aria-label={`Remove ${item.title} from cart`}
              className="text-ink-muted hover:bg-danger-soft hover:text-danger"
            >
              {removePending ? (
                <IconLoader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <IconTrash className="size-3.5" aria-hidden="true" />
              )}
              Remove
            </Button>
          </form>
        </div>
      </div>
    </li>
  );
}

export interface ClearCartButtonProps {
  disabled?: boolean;
}

/** Clears every line in the cart after a lightweight confirmation step. */
export function ClearCartButton({ disabled = false }: ClearCartButtonProps) {
  const [state, formAction, pending] = useToastAction(clearCartAction);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      setConfirming(false);
    }
  }, [state]);

  if (!confirming) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={disabled || pending}
        onClick={() => setConfirming(true)}
        className="text-ink-muted hover:bg-danger-soft hover:text-danger"
      >
        <IconShoppingCart className="size-3.5" aria-hidden="true" />
        Clear cart
      </Button>
    );
  }

  return (
    <form action={formAction} className="inline-flex items-center gap-1.5">
      <span className="text-xs font-medium text-ink-muted">Remove all items?</span>
      <Button
        type="submit"
        variant="danger"
        size="sm"
        disabled={pending}
      >
        {pending ? <IconLoader2 className="size-3.5 animate-spin" aria-hidden="true" /> : null}
        Yes, clear
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={pending}
        onClick={() => setConfirming(false)}
      >
        Cancel
      </Button>
    </form>
  );
}

export default CartItemRow;
