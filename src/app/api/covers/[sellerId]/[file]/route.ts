import { storage } from "@/lib/storage/storage";
import { parseCoverUrl } from "@/lib/utils/cover";

export const runtime = "nodejs";

/**
 * GET /api/covers/[sellerId]/[file] — product covers, open to everyone. Only the
 * covers folder can be reached. The name is random and never reused, so browsers
 * may keep the picture for good.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ sellerId: string; file: string }> },
) {
  const { sellerId, file } = await context.params;
  const cover = parseCoverUrl(`/api/covers/${sellerId}/${file}`);
  if (!cover) return new Response("Not found", { status: 404 });

  try {
    const object = await storage.openObject(cover.key);
    if (!object) return new Response("Not found", { status: 404 });
    return new Response(object.body, {
      headers: {
        "Content-Type": "image/webp",
        "Content-Length": String(object.sizeBytes),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[covers] failed to read a cover", error);
    return new Response("The cover could not be loaded", { status: 502 });
  }
}
