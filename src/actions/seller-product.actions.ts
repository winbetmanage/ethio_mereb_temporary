"use server";
/**
 * Seller product Server Actions.
 *
 * The product form (client) sends a JSON `payload` field. It is re-validated
 * here with the same Zod schema the UI uses, then passed to the product review
 * service which enforces ownership, category/type scope rules and file checks.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/guards";
import { setFlash } from "@/lib/flash";
import { productPayloadSchema } from "@/lib/validators/product.schema";
import { submitProduct, updateProductCover } from "@/server/services/product-review.service";
import type { ActionState } from "@/types";
import { parseInput, stringField, toActionError } from "./helpers";

export async function saveProductAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let destination: string | null = null;

  try {
    const session = await requireRole("SELLER", "/seller-dashboard/products/new");

    const raw = stringField(formData, "payload");
    if (!raw) {
      return {
        ok: false,
        message: "The form data was missing. Refresh the page and try again.",
      };
    }

    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      return {
        ok: false,
        message: "The form data was invalid. Refresh the page and try again.",
      };
    }

    const payload = parseInput(productPayloadSchema, json);
    const result = await submitProduct({ id: session.id, role: session.role }, payload);

    revalidatePath("/seller-dashboard/products");
    revalidatePath("/seller-dashboard");
    revalidatePath("/catalog");
    revalidatePath("/");
    revalidatePath(`/seller-dashboard/products/${result.productId}/edit`);
    if (result.status === "PENDING_REVIEW") revalidatePath("/admin/products");
    if (result.status === "PENDING_REVIEW") revalidatePath("/admin");

    await setFlash(payload.submit ? "Product submitted for review." : "Draft saved.");
    destination = `/seller-dashboard/products?saved=${payload.submit ? "submitted" : "draft"}`;
  } catch (error) {
    return toActionError(error);
  }

  redirect(destination);
}

/** Save a new front cover. It shows at once and does not send the product back for review. */
export async function updateProductCoverAction(productId: string, url: string): Promise<ActionState> {
  try {
    const session = await requireRole("SELLER", "/seller-dashboard/products");
    const { slug } = await updateProductCover(
      { id: session.id, role: session.role },
      { productId: String(productId), url: String(url) },
    );
    revalidatePath("/seller-dashboard", "layout");
    revalidatePath("/admin/products");
    revalidatePath("/catalog");
    revalidatePath("/");
    revalidatePath(`/product/${slug}`);
    return { ok: true, message: "Cover updated." };
  } catch (error) {
    return toActionError(error);
  }
}
