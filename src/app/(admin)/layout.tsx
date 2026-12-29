import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AdminSidebar, AdminTopbar } from "@/components/admin/AdminSidebar";
import { SidebarInset, SidebarProvider } from "@/components/shadcn/sidebar";
import { SIDEBAR_COOKIE } from "@/config/navigation";
import { requireRole } from "@/lib/auth/guards";
import { getAdminQueueCounts } from "@/server/queries/admin.queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Admin console",
    template: "%s · Admin console · Ethiomereb",
  },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireRole("ADMIN");
  const [counts, cookieStore] = await Promise.all([getAdminQueueCounts(), cookies()]);

  return (
    <SidebarProvider defaultOpen={cookieStore.get(SIDEBAR_COOKIE)?.value !== "false"}>
      <AdminSidebar user={{ name: session.name, email: session.email }} counts={counts} />
      <SidebarInset>
        <AdminTopbar />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
