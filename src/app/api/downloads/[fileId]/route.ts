import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { contentDisposition, storage, type StoredObject } from "@/lib/storage/storage";
import { FUNDED_ORDER_STATUSES } from "@/server/queries/buyer.queries";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** MIME types that may be rendered in the browser with `?inline=1`. */
const INLINE_SAFE_MIME_TYPES: ReadonlySet<string> = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

function errorResponse(status: number, error: string): NextResponse {
  return NextResponse.json(
    { error },
    { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
  );
}

function sanitizeHeaderFileName(fileName: string): string {
  return fileName.replace(/[\r\n"\\]/g, "_").slice(0, 180) || "download";
}

function inlineDisposition(fileName: string): string {
  const safe = sanitizeHeaderFileName(fileName);
  const ascii = safe.replace(/[^\x20-\x7E]/g, "_");
  return `inline; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(safe)}`;
}

/** Best-effort client IP extraction for the download audit log. */
function getClientIp(request: NextRequest): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim().slice(0, 64) || null;
  return request.headers.get("x-real-ip")?.trim().slice(0, 64) || null;
}

/**
 * GET /api/downloads/[fileId] — authorised private file access.
 *
 * Access rules:
 *  - ADMIN: every file.
 *  - Uploader: files they uploaded.
 *  - Seller: own product files, own order deliverables, own KYC documents.
 *  - Buyer: PRODUCT_FILE for a product they bought in a funded order,
 *           ORDER_DELIVERABLE attached to their funded order item,
 *           PAYMENT_RECEIPT for their own orders, DISPUTE_EVIDENCE for their own orders.
 *
 * Buyer downloads of PRODUCT_FILE / ORDER_DELIVERABLE are recorded in DownloadLog.
 * `?inline=1` renders safe media types inline; everything else is an attachment.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ fileId: string }> },
) {
  const { fileId } = await context.params;
  if (!fileId) return errorResponse(400, "Missing file id.");

  const session = await getSession();
  if (!session) return errorResponse(401, "You must be signed in to download files.");

  const file = await prisma.fileAsset.findUnique({
    where: { id: fileId },
    select: {
      id: true,
      key: true,
      fileName: true,
      mimeType: true,
      purpose: true,
      uploadedById: true,
      productFile: {
        select: {
          productId: true,
          product: { select: { sellerId: true } },
        },
      },
      deliverables: {
        select: {
          orderItemId: true,
          orderItem: {
            select: {
              sellerId: true,
              order: { select: { buyerId: true, status: true } },
            },
          },
        },
      },
      payments: { select: { order: { select: { buyerId: true } } } },
      kycDocuments: { select: { sellerId: true } },
      kycBusinessLicenses: { select: { sellerId: true } },
      disputes: { select: { order: { select: { buyerId: true } } } },
    },
  });

  if (!file) return errorResponse(404, "File not found.");

  let allowed = session.role === "ADMIN" || file.uploadedById === session.id;
  /** Set when a buyer downloads purchased content — recorded in DownloadLog. */
  let logOrderItemId: string | null | undefined;

  if (!allowed) {
    switch (file.purpose) {
      case "PRODUCT_FILE": {
        const productFile = file.productFile;
        if (productFile) {
          if (session.sellerId && productFile.product.sellerId === session.sellerId) {
            allowed = true;
          } else {
            const orderItem = await prisma.orderItem.findFirst({
              where: {
                productId: productFile.productId,
                order: { buyerId: session.id, status: { in: FUNDED_ORDER_STATUSES } },
              },
              select: { id: true },
            });
            if (orderItem) {
              allowed = true;
              logOrderItemId = orderItem.id;
            }
          }
        }
        break;
      }

      case "ORDER_DELIVERABLE": {
        if (session.sellerId && file.deliverables.some((d) => d.orderItem.sellerId === session.sellerId)) {
          allowed = true;
        } else {
          const deliverable = file.deliverables.find(
            (d) =>
              d.orderItem.order.buyerId === session.id &&
              FUNDED_ORDER_STATUSES.includes(d.orderItem.order.status),
          );
          if (deliverable) {
            allowed = true;
            logOrderItemId = deliverable.orderItemId;
          }
        }
        break;
      }

      case "PAYMENT_RECEIPT": {
        if (file.payments.some((payment) => payment.order.buyerId === session.id)) {
          allowed = true;
        }
        break;
      }

      case "DISPUTE_EVIDENCE": {
        if (file.disputes.some((dispute) => dispute.order.buyerId === session.id)) {
          allowed = true;
        }
        break;
      }

      case "KYC_DOCUMENT": {
        if (
          session.sellerId &&
          (file.kycDocuments.some((doc) => doc.sellerId === session.sellerId) ||
            file.kycBusinessLicenses.some((doc) => doc.sellerId === session.sellerId))
        ) {
          allowed = true;
        }
        break;
      }
    }
  }

  if (!allowed) return errorResponse(403, "You do not have access to this file.");

  // Audit buyer downloads of purchased content (best-effort; never blocks the download).
  if (logOrderItemId) {
    try {
      await prisma.downloadLog.create({
        data: {
          fileId: file.id,
          userId: session.id,
          orderItemId: logOrderItemId,
          ipAddress: getClientIp(request),
          userAgent: request.headers.get("user-agent")?.slice(0, 500) ?? null,
        },
      });
    } catch (error) {
      console.error("[downloads] failed to write download log", error);
    }
  }

  const wantsInline =
    request.nextUrl.searchParams.get("inline") === "1" && INLINE_SAFE_MIME_TYPES.has(file.mimeType);
  const disposition = wantsInline ? inlineDisposition(file.fileName) : contentDisposition(file.fileName);

  // S3-compatible driver: redirect to a short-lived presigned URL.
  if (storage.driver() === "s3") {
    try {
      const signedUrl = await storage.getSignedDownloadUrl(file.key, {
        downloadFileName: wantsInline ? undefined : file.fileName,
      });
      if (signedUrl) {
        return NextResponse.redirect(signedUrl, {
          status: 302,
          headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
        });
      }
    } catch (error) {
      console.error("[downloads] failed to sign S3 URL", error);
      return errorResponse(502, "The file could not be prepared for download.");
    }
  }

  // Other drivers: send the private object back through this route.
  let object: StoredObject | null;
  try {
    object = await storage.openObject(file.key);
  } catch (error) {
    console.error("[downloads] failed to read stored object", error);
    return errorResponse(502, "The file could not be read. Please try again.");
  }
  if (!object) return errorResponse(404, "File contents are no longer available.");

  return new NextResponse(object.body, {
    status: 200,
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(object.sizeBytes),
      "Content-Disposition": disposition,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
