/**
 * Private file storage abstraction.
 *
 * Drivers
 *  - "local" (default): files are written under STORAGE_LOCAL_DIR (never inside
 *    public/). They are streamed back to authorised users by /api/downloads/[fileId].
 *  - "s3": any S3-compatible store (AWS S3, Cloudflare R2, MinIO, …). The download
 *    route redirects to a short-lived presigned URL instead of proxying bytes.
 *  - "vercel-blob": a PRIVATE Vercel Blob store (BLOB_READ_WRITE_TOKEN). Files are
 *    streamed through the download route, so a blob URL never reaches the browser.
 *
 * Objects are ALWAYS private. Product covers are the only files
 * shown publicly, through /api/covers. Every object is registered as a FileAsset row whose id is the
 * `fileId` used by the download route for access control.
 */
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { del, get, put } from "@vercel/blob";

export type StorageDriver = "local" | "s3" | "vercel-blob";

export type StoragePrefix = "receipts" | "products" | "kyc" | "deliverables" | "disputes" | "covers";

export interface PutObjectInput {
  key: string;
  body: Buffer;
  contentType: string;
}

export interface StoredObject {
  body: ReadableStream<Uint8Array> | Uint8Array<ArrayBuffer>;
  sizeBytes: number;
}

export interface SignedUrlOptions {
  /** Presigned URL lifetime for the s3 driver (default from env or 300s). */
  expiresInSeconds?: number;
  /** Suggested file name for the browser's "Save as…" dialog. */
  downloadFileName?: string;
}

const DEFAULT_LOCAL_DIR = ".storage/private";
const DEFAULT_SIGNED_URL_TTL_SECONDS = 300;
const MAX_SIGNED_URL_TTL_SECONDS = 3600;

export function getStorageDriver(): StorageDriver {
  const driver = process.env.STORAGE_DRIVER?.trim().toLowerCase();
  return driver === "s3" || driver === "vercel-blob" ? driver : "local";
}

/** Hard ceiling for a single upload, from STORAGE_MAX_UPLOAD_MB (default 200MB). */
export function getGlobalMaxUploadBytes(): number {
  const mb = Number(process.env.STORAGE_MAX_UPLOAD_MB);
  const safeMb = Number.isFinite(mb) && mb > 0 ? Math.min(mb, 1024) : 200;
  return Math.floor(safeMb * 1024 * 1024);
}

// ---------------------------------------------------------------------------
// Key handling
// ---------------------------------------------------------------------------

/**
 * Build an unguessable, path-safe storage key:
 *   receipts/<orderId>/<uuid>.pdf
 *   products/<sellerId>/<uuid>.zip
 */
export function buildStorageKey(prefix: StoragePrefix, scopeId: string, originalFileName: string): string {
  const rawExtension = path.extname(originalFileName || "").toLowerCase();
  const extension = /^\.[a-z0-9]{1,10}$/.test(rawExtension) ? rawExtension : "";
  const safeScope = scopeId.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 64) || "misc";
  return `${prefix}/${safeScope}/${randomUUID()}${extension}`;
}

/** Validate a storage key and make sure it cannot escape the storage root. */
function assertSafeKey(key: string): string {
  const normalized = key.replace(/\\/g, "/").replace(/^\/+/, "");
  const segments = normalized.split("/");
  if (!normalized || segments.some((segment) => segment === "" || segment === "." || segment === "..")) {
    throw new Error("Invalid storage key");
  }
  return normalized;
}

// ---------------------------------------------------------------------------
// Local driver
// ---------------------------------------------------------------------------

function getLocalRoot(): string {
  const configured = process.env.STORAGE_LOCAL_DIR?.trim() || DEFAULT_LOCAL_DIR;
  return path.resolve(process.cwd(), configured);
}

function resolveLocalPath(key: string): string {
  const root = getLocalRoot();
  const fullPath = path.resolve(root, assertSafeKey(key));
  if (fullPath !== root && !fullPath.startsWith(root + path.sep)) {
    throw new Error("Storage key escapes the storage root");
  }
  return fullPath;
}

// ---------------------------------------------------------------------------
// S3-compatible driver (lazy-loaded so local development needs no credentials)
// ---------------------------------------------------------------------------

let cachedS3Client: S3Client | null = null;

function getS3Bucket(): string {
  const bucket = process.env.STORAGE_S3_BUCKET?.trim();
  if (!bucket) throw new Error("STORAGE_S3_BUCKET is required when STORAGE_DRIVER=s3");
  return bucket;
}

function getS3Client(): S3Client {
  if (cachedS3Client) return cachedS3Client;
  const accessKeyId = process.env.STORAGE_S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.STORAGE_S3_SECRET_ACCESS_KEY?.trim();
  const endpoint = process.env.STORAGE_S3_ENDPOINT?.trim() || undefined;

  cachedS3Client = new S3Client({
    region: process.env.STORAGE_S3_REGION?.trim() || "auto",
    endpoint,
    forcePathStyle: process.env.STORAGE_S3_FORCE_PATH_STYLE === "true",
    credentials:
      accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey } : undefined,
  });
  return cachedS3Client;
}

// ---------------------------------------------------------------------------
// Vercel Blob driver
// ---------------------------------------------------------------------------

/** Above this size a file is sent in parts, and only a failed part is sent again. */
const BLOB_MULTIPART_BYTES = 10 * 1024 * 1024;

function getBlobToken(): string {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!token) throw new Error("BLOB_READ_WRITE_TOKEN is required when STORAGE_DRIVER=vercel-blob");
  return token;
}

/** Repeat a request when the network drops it; answers from Vercel are never retried. */
async function withNetworkRetry<T>(request: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await request();
    } catch (error) {
      const dropped = error instanceof TypeError && error.message === "fetch failed";
      if (!dropped || attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
    }
  }
}

function sanitizeHeaderFileName(fileName: string): string {
  return fileName.replace(/[\r\n"\\]/g, "_").slice(0, 180) || "download";
}

function contentDisposition(fileName: string): string {
  const ascii = sanitizeHeaderFileName(fileName).replace(/[^\x20-\x7E]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(sanitizeHeaderFileName(fileName))}`;
}

// ---------------------------------------------------------------------------
// Public storage API
// ---------------------------------------------------------------------------

export const storage = {
  driver: getStorageDriver,

  /** Store a private object. Overwrites are impossible in practice (uuid keys). */
  async putObject(input: PutObjectInput): Promise<void> {
    const key = assertSafeKey(input.key);
    if (getStorageDriver() === "vercel-blob") {
      await put(key, input.body, {
        access: "private",
        contentType: input.contentType,
        addRandomSuffix: false,
        multipart: input.body.byteLength > BLOB_MULTIPART_BYTES,
        token: getBlobToken(),
      });
      return;
    }
    if (getStorageDriver() === "s3") {
      await getS3Client().send(
        new PutObjectCommand({
          Bucket: getS3Bucket(),
          Key: key,
          Body: input.body,
          ContentType: input.contentType,
          ContentLength: input.body.byteLength,
        }),
      );
      return;
    }

    const filePath = resolveLocalPath(key);
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, input.body);
  },

  /** Open a private object for sending to an authorised user. Null when it no longer exists. */
  async openObject(key: string): Promise<StoredObject | null> {
    const safeKey = assertSafeKey(key);
    const driver = getStorageDriver();

    if (driver === "vercel-blob") {
      const result = await withNetworkRetry(() =>
        get(safeKey, { access: "private", token: getBlobToken() }),
      );
      return result?.statusCode === 200 ? { body: result.stream, sizeBytes: result.blob.size } : null;
    }

    if (driver === "s3") {
      const result = await getS3Client().send(
        new GetObjectCommand({ Bucket: getS3Bucket(), Key: safeKey }),
      );
      if (!result.Body) return null;
      const bytes = new Uint8Array(await result.Body.transformToByteArray());
      return { body: bytes, sizeBytes: bytes.byteLength };
    }

    try {
      const bytes = new Uint8Array(await readFile(resolveLocalPath(safeKey)));
      return { body: bytes, sizeBytes: bytes.byteLength };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  },

  /** Permanently delete a private object. Missing objects are ignored. */
  async deleteObject(key: string): Promise<void> {
    const safeKey = assertSafeKey(key);
    if (getStorageDriver() === "vercel-blob") {
      await withNetworkRetry(() => del(safeKey, { token: getBlobToken() }));
      return;
    }
    if (getStorageDriver() === "s3") {
      await getS3Client().send(
        new DeleteObjectCommand({ Bucket: getS3Bucket(), Key: safeKey }),
      );
      return;
    }
    try {
      await unlink(resolveLocalPath(safeKey));
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "ENOENT") throw error;
    }
  },

  /**
   * Create a short-lived presigned URL (s3 driver only). Returns null for the
   * other drivers — callers stream the object themselves.
   */
  async getSignedDownloadUrl(key: string, options: SignedUrlOptions = {}): Promise<string | null> {
    if (getStorageDriver() !== "s3") return null;
    const safeKey = assertSafeKey(key);
    const requestedTtl = options.expiresInSeconds ?? Number(process.env.STORAGE_SIGNED_URL_TTL_SECONDS);
    const ttl =
      Number.isFinite(requestedTtl) && requestedTtl > 0
        ? Math.min(Math.floor(requestedTtl), MAX_SIGNED_URL_TTL_SECONDS)
        : DEFAULT_SIGNED_URL_TTL_SECONDS;

    const command = new GetObjectCommand({
      Bucket: getS3Bucket(),
      Key: safeKey,
      ...(options.downloadFileName
        ? { ResponseContentDisposition: contentDisposition(options.downloadFileName) }
        : {}),
    });
    return getSignedUrl(getS3Client(), command, { expiresIn: ttl });
  },
};

export { contentDisposition };
