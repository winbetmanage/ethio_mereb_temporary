import type { Metadata } from "next";
import { cookies } from "next/headers";
import { BuyerSidebar, BuyerTopbar } from "@/components/buyer/BuyerSidebar";
import { SidebarInset, SidebarProvider } from "@/components/shadcn/sidebar";
import { SIDEBAR_COOKIE } from "@/config/navigation";
import { requireRole } from "@/lib/auth/guards";
import { getBuyerNavCounts } from "@/server/queries/buyer.queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "My account",
    template: "%s · My account · Ethiomereb",
  },
  robots: { index: false, follow: false },
};

export default async function BuyerLayout({ children }: { children: React.ReactNode }) {
  const session = await requireRole("BUYER");
  const [counts, cookieStore] = await Promise.all([getBuyerNavCounts(session.id), cookies()]);

  return (
    <SidebarProvider defaultOpen={cookieStore.get(SIDEBAR_COOKIE)?.value !== "false"}>
      <BuyerSidebar
        name={session.name}
        email={session.email}
        ordersToAct={counts.ordersToAct}
        cartCount={counts.cartCount}
      />
      <SidebarInset>
        <BuyerTopbar cartCount={counts.cartCount} />
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
