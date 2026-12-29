import type { Metadata } from "next";
import { cookies } from "next/headers";
import { SellerSidebar, SellerTopbar } from "@/components/seller/SellerSidebar";
import { SellerStatusBanner } from "@/components/seller/SellerStatusBanner";
import { SidebarInset, SidebarProvider } from "@/components/shadcn/sidebar";
import { SIDEBAR_COOKIE } from "@/config/navigation";
import { requireSeller } from "@/lib/auth/guards";
import { countItemsToDeliver, getSellerProfileSummary } from "@/server/queries/seller.queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Seller dashboard",
    template: "%s · Seller dashboard · Ethiomereb",
  },
  robots: { index: false, follow: false },
};

export default async function SellerLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSeller();
  const [toDeliver, store, cookieStore] = await Promise.all([
    countItemsToDeliver(session.sellerId),
    getSellerProfileSummary(session.sellerId),
    cookies(),
  ]);
  const status = session.sellerStatus ?? "PENDING";

  return (
    <SidebarProvider defaultOpen={cookieStore.get(SIDEBAR_COOKIE)?.value !== "false"}>
      <SellerSidebar
        storeName={session.storeName ?? session.name}
        email={session.email}
        sellerId={session.sellerId}
        approved={status === "APPROVED"}
        toDeliver={toDeliver}
      />
      <SidebarInset>
        <SellerTopbar />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
          <SellerStatusBanner
            status={status}
            rejectionReason={store?.rejectionReason ?? null}
            detailsComplete={Boolean(store?.bio)}
          />
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
