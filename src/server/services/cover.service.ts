/** Shrinks, stores and removes the front covers sellers upload for their products. */
import { prisma } from "@/lib/db/prisma";
import { buildStorageKey, storage } from "@/lib/storage/storage";
import { COVER_MAX_STORED_BYTES, parseCoverUrl } from "@/lib/utils/cover";
import { shrinkImage } from "./image.service";

/** Covers are stored under 100 KB. */
export function shrinkCover(input: Buffer): Promise<Buffer> {
  return shrinkImage(input, {
    maxBytes: COVER_MAX_STORED_BYTES,
    sides: [1200, 1000, 800, 600, 400, 200],
    qualities: [82, 70, 58, 45],
  });
}

/** Shrink and store a cover. Returns the link to save on the product. */
export async function storeCover(sellerId: string, input: Buffer): Promise<{ url: string; sizeBytes: number }> {
  const body = await shrinkCover(input);
  const key = buildStorageKey("covers", sellerId, "cover.webp");
  await storage.putObject({ key, body, contentType: "image/webp" });
  return { url: `/api/${key}`, sizeBytes: body.byteLength };
}

/** Delete covers no product uses any more. Never fails the change that replaced them. */
export async function removeUnusedCovers(urls: string[]): Promise<void> {
  for (const url of urls) {
    const cover = parseCoverUrl(url);
    if (!cover) continue;
    try {
      if ((await prisma.productImage.count({ where: { url } })) === 0) await storage.deleteObject(cover.key);
    } catch (error) {
      console.error("[covers] failed to remove an old cover", error);
    }
  }
}
