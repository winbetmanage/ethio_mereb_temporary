import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";

/**
 * Prisma 6 singleton. Next.js hot-reloads modules in development, which would
 * otherwise create a new connection pool on every reload.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * The database allows 30 connections for this user, shared by every running copy
 * of the site. Vercel runs several copies and pauses idle ones, and a paused copy
 * cannot close its connections. So each copy opens only a few, and on Vercel the
 * database itself closes any that stay unused (wait_timeout).
 */
function createAdapter(): PrismaMariaDb {
  const raw = process.env.DATABASE_URL;
  if (!raw || !URL.canParse(raw)) throw new Error("DATABASE_URL is missing or is not a valid address.");
  const url = new URL(raw);
  const onVercel = Boolean(process.env.VERCEL);

  return new PrismaMariaDb({
    host: url.hostname,
    port: Number(url.port) || 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
    connectionLimit: Number(url.searchParams.get("connection_limit")) || (onVercel ? 3 : 5),
    // Keep at 1: with 0 this driver never opens a connection at all.
    minimumIdle: 1,
    idleTimeout: 10, // seconds
    connectTimeout: 8_000,
    // When every place is taken, the driver keeps trying this long before a page fails.
    acquireTimeout: 25_000,
    ...(onVercel ? { sessionVariables: { wait_timeout: 20 } } : {}),
  });
}

function createClient(): PrismaClient {
  return new PrismaClient({
    adapter: createAdapter(),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    // The default 5 s is too short for a multi-step save on a remote database.
    // Approving a payment takes about 20 queries, each 0.2 to 0.4 seconds away on a slow day.
    transactionOptions: { maxWait: 26_000, timeout: 60_000 },
  });
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
