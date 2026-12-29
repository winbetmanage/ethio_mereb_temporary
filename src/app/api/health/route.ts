import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

/**
 * Liveness / readiness probe. Verifies the app is running and — when a database
 * is reachable — that MySQL answers a trivial query. Returns 503 when degraded.
 */
export async function GET() {
  const startedAt = Date.now();
  const timestamp = new Date().toISOString();

  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      {
        status: "ok",
        database: "up",
        timestamp,
        latencyMs: Date.now() - startedAt,
      },
      { headers: NO_STORE_HEADERS },
    );
  } catch {
    return NextResponse.json(
      {
        status: "degraded",
        database: "down",
        timestamp,
        latencyMs: Date.now() - startedAt,
        error: "database_unreachable",
      },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }
}
