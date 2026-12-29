"use client";

import { useEffect, useState } from "react";
import { IconHeart, IconLoader2 } from "@tabler/icons-react";
import { toggleWishlistAction } from "@/actions/cart.actions";
import { Button } from "@/components/ui/Button";
import { useToastAction } from "@/lib/hooks/useToastAction";
import { cn } from "@/lib/utils/cn";

export interface WishlistButtonProps {
  productId: string;
  initialSaved?: boolean;
  redirectTo?: string;
  /** "icon" renders a round heart button; "button" renders a labelled outline button. */
  variant?: "icon" | "button";
  className?: string;
}

/** Save / remove a product from the buyer's wishlist. */
export function WishlistButton({
  productId,
  initialSaved = false,
  redirectTo,
  variant = "button",
  className,
}: WishlistButtonProps) {
  const [state, formAction, pending] = useToastAction(toggleWishlistAction);
  const [saved, setSaved] = useState(initialSaved);

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      setSaved((previous) => !previous);
    }
  }, [state]);

  return (
    <form action={formAction} className={cn("inline-flex", className)}>
      <input type="hidden" name="productId" value={productId} />
      {redirectTo ? <input type="hidden" name="redirectTo" value={redirectTo} /> : null}

      {variant === "icon" ? (
        <Button
          type="submit"
          variant="outline"
          size="icon"
          disabled={pending}
          aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
          aria-pressed={saved}
          title={saved ? "Saved to wishlist" : "Save to wishlist"}
        >
          {pending ? (
            <IconLoader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <IconHeart
              className={cn("size-4", saved ? "fill-danger text-danger" : "text-ink-muted")}
              aria-hidden="true"
            />
          )}
        </Button>
      ) : (
        <Button type="submit" variant="outline" size="md" disabled={pending} aria-pressed={saved}>
          {pending ? (
            <IconLoader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <IconHeart
              className={cn("size-4", saved ? "fill-danger text-danger" : "text-ink-muted")}
              aria-hidden="true"
            />
          )}
          {saved ? "Saved to wishlist" : "Save to wishlist"}
        </Button>
      )}
    </form>
  );
}

export default WishlistButton;
