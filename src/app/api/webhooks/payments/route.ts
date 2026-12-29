import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { FEATURE_FLAGS } from "@/config/feature-flags";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function jsonResponse(status: number, body: Record<string, unknown>): NextResponse {
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

/** Constant-time comparison of two hex HMAC signatures. */
function signaturesMatch(provided: string, expected: string): boolean {
  const providedBuffer = Buffer.from(provided.trim().toLowerCase(), "utf8");
  const expectedBuffer = Buffer.from(expected.toLowerCase(), "utf8");
  if (providedBuffer.length === 0 || providedBuffer.length !== expectedBuffer.length) return false;
  return timingSafeEqual(providedBuffer, expectedBuffer);
}

/**
 * POST /api/webhooks/payments — placeholder for automated payment providers
 * (Chapa, Telebirr, Stripe). Intentionally NOT implemented in the MVP:
 *
 *  - While `FEATURE_FLAGS.automatedPayments.enabled` is false the route always
 *    answers 501 and never touches the database. Manual payment proofs are
 *    reviewed by admins in /admin/payments instead.
 *  - Once the flag is enabled, the route verifies the HMAC-SHA256 signature of
 *    the raw body against PAYMENT_WEBHOOK_SECRET (`x-ethiomereb-signature`
 *    header, hex digest), rejects invalid signatures with 401 and still returns
 *    501 until provider-specific processing is implemented.
 */
export async function POST(request: NextRequest) {
  if (!FEATURE_FLAGS.automatedPayments.enabled) {
    return jsonResponse(501, {
      error: "Automated payment webhooks are not enabled.",
      code: "NOT_IMPLEMENTED",
      enabled: false,
    });
  }

  const secret = process.env.PAYMENT_WEBHOOK_SECRET;
  if (!secret || secret.length < 16) {
    return jsonResponse(500, {
      error: "Payment webhook secret is not configured.",
      code: "WEBHOOK_SECRET_MISSING",
    });
  }

  const signature =
    request.headers.get("x-ethiomereb-signature") ?? request.headers.get("x-signature") ?? "";
  const rawBody = await request.text();
  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");

  if (!signaturesMatch(signature.replace(/^sha256=/i, ""), expected)) {
    return jsonResponse(401, {
      error: "Invalid webhook signature.",
      code: "INVALID_SIGNATURE",
    });
  }

  // Signature verified, but provider processing is not implemented in this scaffold.
  return jsonResponse(501, {
    error: "Automated payment webhook processing is not implemented yet.",
    code: "NOT_IMPLEMENTED",
    enabled: true,
  });
}

export async function GET() {
  return NextResponse.json(
    { error: "Use POST to deliver payment webhook events." },
    { status: 405, headers: { ...NO_STORE_HEADERS, Allow: "POST" } },
  );
}
