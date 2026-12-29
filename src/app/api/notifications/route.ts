import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { getAdminNotifications } from "@/server/queries/admin.queries";
import { getUserNotifications } from "@/server/queries/seller.queries";
import { releaseDueEscrows } from "@/server/services/escrow.service";

export const dynamic = "force-dynamic";

/**
 * What the bell shows: work waiting for an admin, or a seller's own messages.
 * Open dashboards ask regularly, so this also frees money whose escrow time is over.
 */
export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  const session = await getSession();
  if (session?.role === "ADMIN") {
    await releaseDueEscrows();
    return NextResponse.json(await getAdminNotifications(), { headers });
  }
  if (session?.role === "SELLER" && session.sellerId) {
    await releaseDueEscrows({ sellerId: session.sellerId });
    return NextResponse.json(await getUserNotifications(session.id), { headers });
  }
  return NextResponse.json({ error: "Not allowed." }, { status: 403, headers });
}
