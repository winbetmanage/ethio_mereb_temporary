/** Product covers uploaded by sellers: shared by the browser and the server. */

/** Every stored cover is smaller than this. */
export const COVER_MAX_STORED_BYTES = 100_000;
/** Largest photo a seller may choose; it is shrunk before storing. */
export const COVER_MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const COVER_ACCEPT = "image/jpeg,image/png,image/webp";

const COVER_URL = /^\/api\/covers\/([a-zA-Z0-9_-]+)\/([0-9a-f-]{36}\.webp)$/;

export function isUploadedCover(url: string): boolean {
  return COVER_URL.test(url);
}

/** Splits a cover link into its seller and storage key, or null for any other link. */
export function parseCoverUrl(url: string): { sellerId: string; key: string } | null {
  const match = COVER_URL.exec(url);
  return match ? { sellerId: match[1]!, key: `covers/${match[1]}/${match[2]}` } : null;
}

/** Uploaded covers are often tall pages, so show them whole instead of cropping the title off. */
export function coverFit(url: string): "object-contain" | "object-cover" {
  return isUploadedCover(url) ? "object-contain" : "object-cover";
}
