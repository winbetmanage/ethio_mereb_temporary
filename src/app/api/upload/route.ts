import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import {
  UPLOAD_PURPOSES,
  UPLOAD_RULES,
  type UploadPurpose,
} from "@/config/marketplace";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import {
  buildStorageKey,
  getGlobalMaxUploadBytes,
  storage,
  type StoragePrefix,
} from "@/lib/storage/storage";
import { shrinkReceipt } from "@/server/services/image.service";
import { DomainError, type UploadedFileRef } from "@/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

/** Roles allowed to upload each purpose (ADMIN may upload every purpose). */
const PURPOSE_ROLES: Record<UploadPurpose, "BUYER" | "SELLER"> = {
  PAYMENT_RECEIPT: "BUYER",
  DISPUTE_EVIDENCE: "BUYER",
  PRODUCT_FILE: "SELLER",
  KYC_DOCUMENT: "SELLER",
  ORDER_DELIVERABLE: "SELLER",
};

const PURPOSE_PREFIX: Record<UploadPurpose, StoragePrefix> = {
  PAYMENT_RECEIPT: "receipts",
  PRODUCT_FILE: "products",
  KYC_DOCUMENT: "kyc",
  ORDER_DELIVERABLE: "deliverables",
  DISPUTE_EVIDENCE: "disputes",
};

/** Purposes whose storage keys are scoped to the seller profile id. */
const SELLER_SCOPED_PURPOSES: ReadonlySet<UploadPurpose> = new Set([
  "PRODUCT_FILE",
  "KYC_DOCUMENT",
  "ORDER_DELIVERABLE",
]);

/** Fallback MIME guesses used only when the browser sends no usable type. */
const EXTENSION_MIME_FALLBACK: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".pdf": "application/pdf",
  ".zip": "application/zip",
  ".rar": "application/x-rar-compressed",
  ".7z": "application/x-7z-compressed",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".mp3": "audio/mpeg",
  ".txt": "text/plain",
  ".csv": "text/csv",
  ".url": "text/uri-list",
};

class UploadError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "UploadError";
  }
}

function errorResponse(status: number, error: string): NextResponse {
  return NextResponse.json({ error }, { status, headers: NO_STORE_HEADERS });
}

function isUploadPurpose(value: string): value is UploadPurpose {
  return (UPLOAD_PURPOSES as readonly string[]).includes(value);
}

function sanitizeFileName(name: string): string {
  const base = path.basename(name).replace(/[\r\n"\\]/g, "_").trim();
  return (base || "upload").slice(0, 255);
}

function resolveMimeType(declared: string, extension: string): string {
  const normalized = declared.split(";")[0]?.trim().toLowerCase() ?? "";
  if (normalized && normalized !== "application/octet-stream") return normalized;
  return EXTENSION_MIME_FALLBACK[extension] ?? normalized;
}

/**
 * POST /api/upload — multipart upload (`file`, `purpose`).
 *
 * Stores the object privately via the configured storage driver, registers a
 * FileAsset row and returns `{ file: UploadedFileRef }` (HTTP 201). Files are
 * never public: bytes are served only through /api/downloads/[fileId].
 */
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse(401, "You must be signed in to upload files.");

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse(400, "Invalid upload request. Send multipart form data with 'file' and 'purpose'.");
  }

  const purposeRaw = formData.get("purpose");
  const fileEntry = formData.get("file");

  if (typeof purposeRaw !== "string" || !isUploadPurpose(purposeRaw)) {
    return errorResponse(400, "Unknown or missing upload purpose.");
  }
  const purpose: UploadPurpose = purposeRaw;

  if (!(fileEntry instanceof File)) {
    return errorResponse(400, "No file was provided.");
  }

  // Role authorisation.
  if (session.role !== "ADMIN") {
    const required = PURPOSE_ROLES[purpose];
    const allowed =
      (required === "BUYER" && session.role === "BUYER") ||
      (required === "SELLER" && session.role === "SELLER");
    if (!allowed) {
      return errorResponse(403, "Your account is not allowed to upload files for this purpose.");
    }
  }

  if (SELLER_SCOPED_PURPOSES.has(purpose) && session.role === "SELLER" && !session.sellerId) {
    return errorResponse(403, "Your seller profile could not be found.");
  }

  if (SELLER_SCOPED_PURPOSES.has(purpose) && session.role === "SELLER" && session.sellerStatus !== "APPROVED") {
    return errorResponse(403, "You can upload files once an admin approves your store.");
  }

  // Size checks: per-purpose limit and the global storage ceiling.
  const rules = UPLOAD_RULES[purpose];
  const maxBytes = Math.min(rules.maxBytes, getGlobalMaxUploadBytes());
  if (fileEntry.size <= 0) {
    return errorResponse(400, "The file is empty.");
  }
  if (fileEntry.size > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    return errorResponse(413, `File is too large. The maximum size for this upload is ${maxMb} MB.`);
  }

  // Extension + MIME validation.
  let fileName = sanitizeFileName(fileEntry.name || "upload");
  const extension = path.extname(fileName).toLowerCase();
  if (!extension || !(rules.extensions as readonly string[]).includes(extension)) {
    return errorResponse(
      415,
      `File type not allowed. Accepted extensions: ${rules.extensions.join(", ")}.`,
    );
  }

  let mimeType = resolveMimeType(fileEntry.type, extension);
  if (!(rules.mimeTypes as readonly string[]).includes(mimeType)) {
    return errorResponse(
      415,
      `File content type not allowed. Accepted types: ${rules.mimeTypes.join(", ")}.`,
    );
  }

  let body: Buffer;
  try {
    body = Buffer.from(await fileEntry.arrayBuffer());
  } catch {
    return errorResponse(400, "The uploaded file could not be read.");
  }
  if (body.byteLength <= 0 || body.byteLength > maxBytes) {
    return errorResponse(413, "The uploaded file exceeds the allowed size.");
  }

  if (purpose === "PAYMENT_RECEIPT") {
    try {
      body = await shrinkReceipt(body);
    } catch (error) {
      if (error instanceof DomainError) return errorResponse(415, error.message);
      throw error;
    }
    fileName = `${path.parse(fileName).name.slice(0, 200)}.webp`;
    mimeType = "image/webp";
  }

  const prefix = PURPOSE_PREFIX[purpose];
  const scopeId =
    SELLER_SCOPED_PURPOSES.has(purpose) && session.sellerId ? session.sellerId : session.id;
  const key = buildStorageKey(prefix, scopeId, fileName);

  try {
    await storage.putObject({ key, body, contentType: mimeType });
  } catch (error) {
    console.error("[upload] failed to store object", error);
    return errorResponse(500, "The file could not be stored. Please try again.");
  }

  try {
    const asset = await prisma.fileAsset.create({
      data: {
        key,
        fileName,
        mimeType,
        sizeBytes: body.byteLength,
        purpose,
        uploadedById: session.id,
      },
      select: {
        id: true,
        fileName: true,
        mimeType: true,
        sizeBytes: true,
        purpose: true,
      },
    });

    const file: UploadedFileRef = {
      fileId: asset.id,
      fileName: asset.fileName,
      mimeType: asset.mimeType,
      sizeBytes: asset.sizeBytes,
      purpose: asset.purpose,
    };

    return NextResponse.json({ file }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error("[upload] failed to register file asset", error);
    try {
      await storage.deleteObject(key);
    } catch (cleanupError) {
      console.error("[upload] failed to clean up stored object", cleanupError);
    }
    return errorResponse(500, "The file could not be registered. Please try again.");
  }
}

export async function GET() {
  return NextResponse.json(
    { error: "Use POST with multipart form data to upload a file." },
    { status: 405, headers: { ...NO_STORE_HEADERS, Allow: "POST" } },
  );
}
