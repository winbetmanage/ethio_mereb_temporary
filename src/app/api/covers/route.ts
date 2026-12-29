import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth/session";
import { COVER_MAX_UPLOAD_BYTES } from "@/lib/utils/cover";
import { storeCover } from "@/server/services/cover.service";
import { DomainError } from "@/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function reply(status: number, body: Record<string, unknown>): NextResponse {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** POST /api/covers — an approved seller uploads a cover (`file`); it is stored under 100 KB. */
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return reply(401, { error: "You must be signed in to upload a cover." });
  if (session.role !== "SELLER" || !session.sellerId || session.sellerStatus !== "APPROVED") {
    return reply(403, { error: "You can upload covers once an admin approves your store." });
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!(file instanceof File) || file.size === 0) return reply(400, { error: "Choose a picture to upload." });
  if (file.size > COVER_MAX_UPLOAD_BYTES) {
    return reply(413, { error: "This picture is too large. Choose one under 10 MB." });
  }

  try {
    const cover = await storeCover(session.sellerId, Buffer.from(await file.arrayBuffer()));
    return reply(201, { ...cover });
  } catch (error) {
    if (error instanceof DomainError) return reply(415, { error: error.message });
    console.error("[covers] failed to store a cover", error);
    return reply(500, { error: "The cover could not be saved. Please try again." });
  }
}
