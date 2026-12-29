import { prisma } from "@/lib/db/prisma";
import { getSession } from "@/lib/auth/session";
import { StoreNav } from "@/components/storefront/StoreNav";
import { StoreFooter } from "@/components/storefront/StoreFooter";
import { BottomNav } from "@/components/storefront/BottomNav";

export const dynamic = "force-dynamic";

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();

  let cartCount = 0;
  if (session?.role === "BUYER") {
    const aggregate = await prisma.cartItem.aggregate({
      where: { userId: session.id },
      _sum: { quantity: true },
    });
    cartCount = aggregate._sum.quantity ?? 0;
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <StoreNav user={session} cartCount={cartCount} />
      <main className="flex-1 pb-20 md:pb-0">{children}</main>
      <StoreFooter />
      <BottomNav cartCount={cartCount} />
    </div>
  );
}
