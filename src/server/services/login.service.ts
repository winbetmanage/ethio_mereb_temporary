/**
 * Email + password login with a temporary lock after repeated failures.
 *
 * Each attempt is counted in the database BEFORE the password is checked, so
 * parallel requests cannot squeeze in extra guesses.
 */
import type { UserRole } from "@prisma/client";
import { hashPassword, needsRehash, verifyAgainstDecoy, verifyPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db/prisma";
import { AUDIT_ACTIONS, writeAuditLog } from "./audit.service";

export const LOGIN_LOCK = { maxAttempts: 5, lockMinutes: 15 } as const;

type LockedResult = { status: "locked"; minutesLeft: number };
type PasswordCheck = { status: "ok" } | { status: "invalid" } | LockedResult;

export type LoginResult =
  | { status: "ok"; user: { id: string; role: UserRole } }
  | { status: "invalid" }
  | { status: "suspended" }
  | LockedResult;

function minutesUntil(date: Date): number {
  return Math.max(1, Math.ceil((date.getTime() - Date.now()) / 60_000));
}

async function lockAccount(user: { id: string; email: string }): Promise<LockedResult> {
  const lockedUntil = new Date(Date.now() + LOGIN_LOCK.lockMinutes * 60_000);
  const locked = await prisma.user.updateMany({
    where: { id: user.id, failedLoginCount: { gte: LOGIN_LOCK.maxAttempts } },
    data: { lockedUntil, failedLoginCount: 0 },
  });
  if (locked.count > 0) {
    await writeAuditLog({
      action: AUDIT_ACTIONS.userLoginLocked,
      entityType: "User",
      entityId: user.id,
      summary: `Login locked for ${LOGIN_LOCK.lockMinutes} minutes after ${LOGIN_LOCK.maxAttempts} failed attempts: ${user.email}`,
      metadata: { email: user.email, lockedUntil: lockedUntil.toISOString() },
    });
  }
  return { status: "locked", minutesLeft: minutesUntil(lockedUntil) };
}

/** Check a password while counting failures towards the lock. */
async function checkPassword(
  user: { id: string; email: string; passwordHash: string },
  password: string,
): Promise<PasswordCheck> {
  const now = new Date();
  const counted = await prisma.user.updateMany({
    where: {
      id: user.id,
      failedLoginCount: { lt: LOGIN_LOCK.maxAttempts },
      OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }],
    },
    data: { failedLoginCount: { increment: 1 } },
  });
  if (counted.count === 0) {
    const current = await prisma.user.findUnique({ where: { id: user.id }, select: { lockedUntil: true } });
    if (current?.lockedUntil && current.lockedUntil > now) {
      return { status: "locked", minutesLeft: minutesUntil(current.lockedUntil) };
    }
    return lockAccount(user);
  }

  if (await verifyPassword(password, user.passwordHash)) return { status: "ok" };

  const current = await prisma.user.findUnique({ where: { id: user.id }, select: { failedLoginCount: true } });
  return (current?.failedLoginCount ?? 0) >= LOGIN_LOCK.maxAttempts ? lockAccount(user) : { status: "invalid" };
}

export async function attemptLogin(email: string, password: string): Promise<LoginResult> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, role: true, status: true, passwordHash: true },
  });
  if (!user) {
    await verifyAgainstDecoy(password);
    return { status: "invalid" };
  }

  const check = await checkPassword(user, password);
  if (check.status !== "ok") return check;

  const suspended = user.status === "SUSPENDED";
  await prisma.user.update({
    where: { id: user.id },
    data: {
      failedLoginCount: 0,
      lockedUntil: null,
      ...(suspended ? {} : { lastLoginAt: new Date() }),
      ...(needsRehash(user.passwordHash) ? { passwordHash: await hashPassword(password) } : {}),
    },
  });
  if (suspended) return { status: "suspended" };

  await writeAuditLog({
    actor: { id: user.id, role: user.role },
    action: AUDIT_ACTIONS.userLogin,
    entityType: "User",
    entityId: user.id,
    summary: `${user.email} signed in`,
    metadata: { email: user.email, role: user.role },
  });
  return { status: "ok", user: { id: user.id, role: user.role } };
}

/**
 * Replace a user's password after checking the current one. Sessions are tied to
 * the stored hash (see lib/auth/session.ts), so this signs out every device; the
 * caller issues a fresh session for the one making the change.
 */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<PasswordCheck> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, role: true, passwordHash: true },
  });
  if (!user) return { status: "invalid" };

  const check = await checkPassword(user, currentPassword);
  if (check.status !== "ok") return check;

  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash, failedLoginCount: 0, lockedUntil: null },
    });
    await writeAuditLog(
      {
        actor: { id: user.id, role: user.role },
        action: AUDIT_ACTIONS.userPasswordChanged,
        entityType: "User",
        entityId: user.id,
        summary: `${user.email} changed their password`,
      },
      tx,
    );
  });
  return { status: "ok" };
}
