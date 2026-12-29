/** Makes uploaded pictures small before they are stored. */
import sharp from "sharp";
import { DomainError } from "@/types";

const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp"]);
const MAX_INPUT_PIXELS = 60_000_000;

export interface ShrinkOptions {
  /** The result is always smaller than this. */
  maxBytes: number;
  /** Longest side to try, largest first. */
  sides: number[];
  /** WebP qualities to try at each size, best first. */
  qualities: number[];
}

/**
 * Turn any photo into a small WebP. Quality drops first, then size, so the
 * result stays as sharp as it can. Hidden photo data (such as GPS) is dropped.
 */
export async function shrinkImage(input: Buffer, { maxBytes, sides, qualities }: ShrinkOptions): Promise<Buffer> {
  try {
    const { format } = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
    if (!format || !ALLOWED_FORMATS.has(format)) throw new Error("unsupported format");

    for (const side of sides) {
      const resized = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
        .rotate() // follow the phone's orientation
        .resize({ width: side, height: side, fit: "inside", withoutEnlargement: true })
        .toColourspace("srgb")
        .png({ compressionLevel: 1 })
        .toBuffer();
      for (const quality of qualities) {
        const output = await sharp(resized).webp({ quality, effort: 4 }).toBuffer();
        if (output.byteLength < maxBytes) return output;
      }
    }
  } catch {
    throw new DomainError("VALIDATION", "This picture could not be read. Choose a JPG, PNG or WebP photo.");
  }
  throw new DomainError("VALIDATION", "This picture could not be made small enough. Choose another one.");
}

/** Payment screenshots: under 50 KB, kept large enough to read the transaction ID. */
export function shrinkReceipt(input: Buffer): Promise<Buffer> {
  return shrinkImage(input, { maxBytes: 50_000, sides: [1800, 1500, 1200, 1000, 800, 600, 400], qualities: [75, 60, 45, 32] });
}
