import { PrismaClient } from "@prisma/client";

/**
 * Prisma 6 singleton. Next.js hot-reloads modules in development, which would
 * otherwise create a new connection pool on every reload.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * The database is remote and limits connections per user, so open fewer of them
 * and wait longer for each. Values already in DATABASE_URL win.
 */
function databaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw || !URL.canParse(raw)) return raw;
  const url = new URL(raw);
  const defaults = { connection_limit: "8", connect_timeout: "8", pool_timeout: "30" };
  for (const [name, value] of Object.entries(defaults)) {
    if (!url.searchParams.has(name)) url.searchParams.set(name, value);
  }
  return url.toString();
}

function createClient(): PrismaClient {
  const client = new PrismaClient({
    datasourceUrl: databaseUrl(),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    // The default 5 s is too short for a multi-step save on a remote database.
    // Approving a payment takes about 20 queries, each 0.2 to 0.4 seconds away on a slow day.
    transactionOptions: { maxWait: 15_000, timeout: 60_000 },
  });

  // P1001 (server not reached) and "max_user_connections" (all places taken for a moment)
  // mean no connection was opened, so the query never ran and is safe to repeat.
  const retrying = client.$extends({
    query: {
      async $allOperations({ args, query }) {
        for (let attempt = 1; ; attempt += 1) {
          try {
            return await query(args);
          } catch (error) {
            const code = (error as { code?: string; errorCode?: string }).code ?? (error as { errorCode?: string }).errorCode;
            const full = String((error as Error).message).includes("max_user_connections");
            if ((code !== "P1001" && !full) || attempt === (full ? 5 : 3)) throw error;
            await new Promise((resolve) => setTimeout(resolve, (full ? 700 : 200) * attempt));
          }
        }
      },
    },
  });
  // Only behaviour changes, so callers keep the plain client type.
  return retrying as unknown as PrismaClient;
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
