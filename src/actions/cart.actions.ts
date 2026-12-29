"use server";
/**
 * Cart & wishlist Server Actions (buyer role).
 * Every action re-validates input, enforces the BUYER role, calls the order
 * service and revalidates the affected routes.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loginUrl, requireRole, sanitizeNextPath } from "@/lib/auth/guards";
import { getSession } from "@/lib/auth/session";
import {
  addToCartSchema,
  removeCartItemSchema,
  updateCartItemSchema,
} from "@/lib/validators/checkout.schema";
import {
  addToCart,
  clearCart,
  removeCartItem,
  toggleWishlistItem,
  updateCartItemQuantity,
} from "@/server/services/order.service";
import type { ActionState } from "@/types";
import { optionalString, parseInput, stringField, toActionError } from "./helpers";

export async function addToCartAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const redirectTo = sanitizeNextPath(stringField(formData, "redirectTo") || "/cart", "/cart");
  const session = await getSession();
  const buyNow = stringField(formData, "intent") === "buy";
  if (!session) {
    const buyUrl = `/buy/${encodeURIComponent(stringField(formData, "productId"))}?quantity=${encodeURIComponent(stringField(formData, "quantity") || "1")}`;
    redirect(loginUrl(buyNow ? buyUrl : redirectTo));
  }
  if (session.role !== "BUYER") {
    return {
      ok: false,
      message: "Only buyer accounts can purchase. Log in with a buyer account to add items to your cart.",
    };
  }

  try {
    const input = parseInput(addToCartSchema, {
      productId: formData.get("productId"),
      quantity: optionalString(formData, "quantity") ?? 1,
    });
    await addToCart(session.id, input, { exact: buyNow });
    revalidatePath("/cart");
    revalidatePath("/checkout");
  } catch (error) {
    return toActionError(error);
  }
  if (buyNow) redirect("/checkout");
  return { ok: true, message: "Added to cart." };
}

export async function updateCartItemAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("BUYER", "/cart");
    const input = parseInput(updateCartItemSchema, {
      cartItemId: formData.get("cartItemId"),
      quantity: formData.get("quantity"),
    });
    await updateCartItemQuantity(session.id, input);
    revalidatePath("/cart");
    revalidatePath("/checkout");
    return { ok: true, message: "Cart updated." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function removeCartItemAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("BUYER", "/cart");
    const input = parseInput(removeCartItemSchema, {
      cartItemId: formData.get("cartItemId"),
    });
    await removeCartItem(session.id, input.cartItemId);
    revalidatePath("/cart");
    revalidatePath("/checkout");
    return { ok: true, message: "Item removed from cart." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function clearCartAction(
  _prevState: ActionState,
  _formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("BUYER", "/cart");
    await clearCart(session.id);
    revalidatePath("/cart");
    revalidatePath("/checkout");
    return { ok: true, message: "Cart cleared." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function toggleWishlistAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const redirectTo = sanitizeNextPath(stringField(formData, "redirectTo") || "/wishlist", "/wishlist");
  const session = await getSession();
  if (!session) redirect(loginUrl(redirectTo));
  if (session.role !== "BUYER") {
    return { ok: false, message: "Only buyer accounts can save products to a wishlist." };
  }

  try {
    const productId = stringField(formData, "productId");
    if (productId.length < 8) {
      return { ok: false, message: "This product is not available right now." };
    }
    const result = await toggleWishlistItem(session.id, productId);
    revalidatePath("/wishlist");
    return {
      ok: true,
      message: result.added ? "Saved to your wishlist." : "Removed from your wishlist.",
    };
  } catch (error) {
    return toActionError(error);
  }
}
