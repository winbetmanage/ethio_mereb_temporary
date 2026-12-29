/**
 * Route guards for Server Components, layouts and pages.
 *
 * Layouts call these to protect whole route groups; Server Actions must NOT
 * rely on guards alone — every service re-checks ownership and actor role.
 */
import { redirect } from "next/navigation";
import { ROLE_HOME } from "@/config/navigation";
import type { SessionUser, UserRole } from "@/types";
import { getSession } from "./session";

export { ROLE_HOME };

/** Only allow same-origin relative paths as `next` targets (prevents open redirects). */
export function sanitizeNextPath(next: string | null | undefined, fallback = "/"): string {
  if (!next) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

export function loginUrl(nextPath?: string): string {
  const next = sanitizeNextPath(nextPath, "");
  return next && next !== "/" ? `/login?next=${encodeURIComponent(next)}` : "/login";
}

/** Require any authenticated user; redirects to /login otherwise. */
export async function requireAuth(nextPath = "/"): Promise<SessionUser> {
  const session = await getSession();
  if (!session) redirect(loginUrl(nextPath));
  return session;
}

/**
 * Require a specific role. Anonymous visitors go to /login (with `next`),
 * authenticated users with another role are sent to their own dashboard.
 */
export async function requireRole(role: UserRole, nextPath?: string): Promise<SessionUser> {
  const session = await getSession();
  if (!session) redirect(loginUrl(nextPath ?? ROLE_HOME[role]));
  if (session.role !== role) redirect(ROLE_HOME[session.role]);
  if (role === "SELLER" && !session.sellerId) redirect("/become-seller");
  return session;
}

/**
 * Require a SELLER with a store and narrow `sellerId`. The store may still be
 * waiting for approval: use `requireApprovedSeller` for anything that adds or sells.
 */
export async function requireSeller(): Promise<SessionUser & { sellerId: string }> {
  const session = await requireRole("SELLER", "/seller-dashboard");
  if (!session.sellerId) redirect("/become-seller");
  return session as SessionUser & { sellerId: string };
}

/** Require a seller an admin has approved; others go back to their overview. */
export async function requireApprovedSeller(): Promise<SessionUser & { sellerId: string }> {
  const session = await requireSeller();
  if (session.sellerStatus !== "APPROVED") redirect("/seller-dashboard");
  return session;
}

/** For auth pages: send already-authenticated users to their dashboard. */
export async function redirectIfAuthenticated(fallback?: string): Promise<void> {
  const session = await getSession();
  if (session) redirect(fallback ?? ROLE_HOME[session.role]);
}
