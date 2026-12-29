import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loginUrl, requireRole } from "@/lib/auth/guards";
import { getSession } from "@/lib/auth/session";
import { addToCartSchema } from "@/lib/validators/checkout.schema";
import { addToCart } from "@/server/services/order.service";
import { DomainError } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Buy", robots: { index: false } };

interface BuyPageProps {
  params: Promise<{ productId: string }>;
  searchParams: Promise<{ quantity?: string | string[] }>;
}

/**
 * Where "Buy now" continues after a visitor logs in: puts the product in the
 * cart and goes straight to paying. A page and not a route handler, so the
 * address changes to /checkout. Never link here with next/link (prefetch).
 */
export default async function BuyPage({ params, searchParams }: BuyPageProps) {
  const [{ productId }, { quantity }] = await Promise.all([params, searchParams]);
  const amount = typeof quantity === "string" ? quantity : "1";
  if (!(await getSession())) redirect(loginUrl(`/buy/${encodeURIComponent(productId)}?quantity=${encodeURIComponent(amount)}`));
  const session = await requireRole("BUYER");

  const input = addToCartSchema.safeParse({ productId, quantity: amount });
  if (!input.success) redirect("/catalog");
  try {
    await addToCart(session.id, input.data, { exact: true });
  } catch (error) {
    if (error instanceof DomainError) redirect("/catalog");
    throw error;
  }
  redirect("/checkout");
}
