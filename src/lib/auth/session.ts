/**
 * Stateless session handling.
 *
 * A signed, httpOnly JWT cookie carries the user id (`sub`) and a fingerprint of
 * the password hash (`pwd`), so changing the password ends every older session. Every call to
 * getSession() re-reads the user (role, status, seller profile) from the
 * database, so role changes (e.g. buyer → seller after approval) and account
 * suspensions take effect immediately without re-login.
 */
import { createHash } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "@/lib/db/prisma";
import type { SessionUser } from "@/types";

const DEFAULT_COOKIE_NAME = "ethiomereb_session";
const DEFAULT_TTL_DAYS = 14;
const TOKEN_ISSUER = "ethiomereb";
const TOKEN_AUDIENCE = "ethiomereb:session";

// Development-only fallback. Production requires a real AUTH_SECRET (see getSecretKey).
const DEV_FALLBACK_SECRET = "ethiomereb-local-development-secret-do-not-use-in-production";

/** Example value from the env template. It is public, so it must never sign sessions. */
const TEMPLATE_SECRET = "replace-with-a-long-random-secret-at-least-32-chars";

export function getSessionCookieName(): string {
  return process.env.SESSION_COOKIE_NAME?.trim() || DEFAULT_COOKIE_NAME;
}

export function getSessionTtlSeconds(): number {
  const days = Number(process.env.SESSION_TTL_DAYS);
  const safeDays = Number.isFinite(days) && days > 0 ? Math.min(days, 90) : DEFAULT_TTL_DAYS;
  return Math.floor(safeDays * 24 * 60 * 60);
}

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32 || secret === TEMPLATE_SECRET) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET must be set to a random string of at least 32 characters.");
    }
    console.warn("[auth] AUTH_SECRET is missing, too short or still the template value — using an insecure development fallback.");
    return new TextEncoder().encode(DEV_FALLBACK_SECRET);
  }
  return new TextEncoder().encode(secret);
}

/** Short one-way fingerprint of the stored password hash. */
function passwordFingerprint(passwordHash: string): string {
  return createHash("sha256").update(passwordHash).digest("base64url").slice(0, 22);
}

export async function signSessionToken(userId: string): Promise<string> {
  const { passwordHash } = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { passwordHash: true },
  });
  return new SignJWT({ pwd: passwordFingerprint(passwordHash) })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(userId)
    .setIssuer(TOKEN_ISSUER)
    .setAudience(TOKEN_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + getSessionTtlSeconds())
    .sign(getSecretKey());
}

/** Returns the token's claims when its signature and dates are valid, otherwise null. */
export async function verifySessionToken(
  token: string | undefined | null,
): Promise<{ userId: string; pwd: string } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    });
    if (typeof payload.sub !== "string" || !payload.sub || typeof payload.pwd !== "string") return null;
    return { userId: payload.sub, pwd: payload.pwd };
  } catch {
    return null;
  }
}

/** Issue the session cookie. Only callable from Server Actions / Route Handlers. */
export async function createSession(userId: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(getSessionCookieName(), await signSessionToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: getSessionTtlSeconds(),
  });
}

/** Clear the session cookie. */
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(getSessionCookieName(), "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

/**
 * Resolve the current session (memoised per request). Returns null when the
 * cookie is missing/invalid, the user no longer exists or is suspended.
 */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(getSessionCookieName())?.value;
  const claims = await verifySessionToken(token);
  if (!claims) return null;

  const user = await prisma.user.findUnique({
    where: { id: claims.userId },
    select: {
      id: true,
      passwordHash: true,
      email: true,
      name: true,
      role: true,
      status: true,
      locale: true,
      membershipTier: true,
      sellerProfile: {
        select: { id: true, storeName: true, status: true, kycStatus: true },
      },
    },
  });

  if (!user || user.status === "SUSPENDED") return null;
  if (passwordFingerprint(user.passwordHash) !== claims.pwd) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    locale: user.locale,
    membershipTier: user.membershipTier,
    sellerId: user.sellerProfile?.id ?? null,
    sellerStatus: user.sellerProfile?.status ?? null,
    storeName: user.sellerProfile?.storeName ?? null,
    kycStatus: user.sellerProfile?.kycStatus ?? null,
  };
});
