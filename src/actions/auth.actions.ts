"use server";
/**
 * Authentication & account Server Actions — thin wrappers that validate input,
 * enforce auth, call Prisma/services, write audit logs and set the session cookie.
 */
import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  becomeSellerSchema,
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from "@/lib/validators/auth.schema";
import { hashPassword } from "@/lib/auth/password";
import {
  createSession,
  destroySession,
} from "@/lib/auth/session";
import { getSession } from "@/lib/auth/session";
import { ROLE_HOME, requireAuth, requireRole, sanitizeNextPath } from "@/lib/auth/guards";
import { setFlash } from "@/lib/flash";
import { prisma } from "@/lib/db/prisma";
import { AUDIT_ACTIONS, writeAuditLog } from "@/server/services/audit.service";
import { attemptLogin, changePassword } from "@/server/services/login.service";
import { DomainError, type ActionState } from "@/types";
import { checkboxField, optionalString, parseInput, stringField, toActionError } from "./helpers";

// ---------------------------------------------------------------------------
// Register / login / logout
// ---------------------------------------------------------------------------

export async function registerAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let destination = ROLE_HOME.BUYER;

  try {
    const input = parseInput(registerSchema, {
      accountType: formData.get("accountType"),
      storeName: optionalString(formData, "storeName") ?? "",
      name: formData.get("name"),
      email: formData.get("email"),
      phone: optionalString(formData, "phone") ?? "",
      password: formData.get("password"),
      confirmPassword: formData.get("confirmPassword"),
      acceptTerms: checkboxField(formData, "acceptTerms"),
    });

    const existing = await prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    });
    if (existing) {
      return {
        ok: false,
        message: "An account with this email already exists.",
        fieldErrors: { email: ["An account with this email already exists. Try logging in instead."] },
      };
    }

    const isSeller = input.accountType === "SELLER";
    const passwordHash = await hashPassword(input.password);
    const slug = isSeller ? await generateUniqueSellerSlug(input.storeName) : "";

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: input.name,
          email: input.email,
          phone: input.phone ?? null,
          passwordHash,
          role: input.accountType,
          lastLoginAt: new Date(),
          // A new store always starts out waiting for an admin.
          ...(isSeller
            ? {
                sellerProfile: {
                  create: { storeName: input.storeName, slug, phone: input.phone, status: "PENDING" },
                },
              }
            : {}),
        },
        select: { id: true, role: true, email: true, sellerProfile: { select: { id: true } } },
      });

      const actor = { id: created.id, role: created.role };
      await writeAuditLog(
        {
          actor,
          action: AUDIT_ACTIONS.userRegistered,
          entityType: "User",
          entityId: created.id,
          summary: `New account registered: ${created.email}`,
          metadata: { email: created.email, role: created.role },
        },
        tx,
      );
      if (created.sellerProfile) {
        await writeAuditLog(
          {
            actor,
            action: AUDIT_ACTIONS.sellerApplied,
            entityType: "SellerProfile",
            entityId: created.sellerProfile.id,
            summary: `Applied to become a seller: ${input.storeName}`,
            metadata: { sellerId: created.sellerProfile.id, storeName: input.storeName },
          },
          tx,
        );
      }
      return created;
    });

    await createSession(user.id);
    if (isSeller) {
      revalidatePath("/admin", "layout");
      await setFlash("Your store is created. An admin will review it shortly.");
      destination = ROLE_HOME.SELLER;
    } else {
      await setFlash("Your account is ready. Welcome to Ethiomereb.");
      destination = sanitizeNextPath(stringField(formData, "next"), ROLE_HOME[user.role]);
    }
  } catch (error) {
    return toActionError(error);
  }

  redirect(destination);
}

export async function loginAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let destination = "/";

  try {
    const input = parseInput(loginSchema, {
      email: formData.get("email"),
      password: formData.get("password"),
      next: optionalString(formData, "next"),
    });

    const genericError: ActionState = {
      ok: false,
      message: "Invalid email or password.",
      fieldErrors: { password: ["Invalid email or password."] },
    };

    const result = await attemptLogin(input.email, input.password);
    if (result.status === "invalid") return genericError;
    if (result.status === "locked") {
      return {
        ok: false,
        message: `Too many failed attempts. Try again in ${result.minutesLeft} minute${result.minutesLeft === 1 ? "" : "s"}.`,
      };
    }
    if (result.status === "suspended") {
      return {
        ok: false,
        message: "This account has been suspended. Please contact support.",
      };
    }
    const { user } = result;

    await createSession(user.id);
    await setFlash("You're logged in.");
    destination = sanitizeNextPath(input.next, ROLE_HOME[user.role]);
  } catch (error) {
    return toActionError(error);
  }

  redirect(destination);
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  await setFlash("You're logged out.");
  revalidatePath("/", "layout");
  redirect("/");
}

// ---------------------------------------------------------------------------
// Become a seller (application / re-application)
// ---------------------------------------------------------------------------

function slugifyStoreName(name: string): string {
  return (
    name
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "seller"
  );
}

async function generateUniqueSellerSlug(storeName: string, excludeSellerId?: string): Promise<string> {
  const base = slugifyStoreName(storeName);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate =
      attempt === 0 ? base : `${base}-${randomBytes(2).toString("hex")}`;
    const existing = await prisma.sellerProfile.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing || existing.id === excludeSellerId) return candidate;
  }
  return `${base}-${randomBytes(3).toString("hex")}`;
}

export async function becomeSellerAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireAuth("/become-seller");
    if (session.role === "ADMIN") {
      return { ok: false, message: "Admin accounts cannot apply to become sellers." };
    }

    const input = parseInput(becomeSellerSchema, {
      storeName: formData.get("storeName"),
      tagline: formData.get("tagline") ?? "",
      bio: formData.get("bio"),
      region: formData.get("region"),
      city: formData.get("city"),
      phone: formData.get("phone"),
      acceptSellerTerms: checkboxField(formData, "acceptSellerTerms"),
    });

    const existing = await prisma.sellerProfile.findUnique({
      where: { userId: session.id },
      select: { id: true, status: true },
    });

    if (existing?.status === "APPROVED") {
      return { ok: false, message: "Your seller account is already approved." };
    }
    if (existing?.status === "PENDING") {
      return {
        ok: false,
        message: "Your seller application is already pending review. We will notify you by email.",
      };
    }
    if (existing?.status === "SUSPENDED") {
      return {
        ok: false,
        message: "Your seller account is suspended. Please contact support.",
      };
    }

    const profileData = {
      storeName: input.storeName,
      tagline: input.tagline || null,
      bio: input.bio,
      region: input.region,
      city: input.city,
      phone: input.phone,
    };

    const seller = await prisma.$transaction(async (tx) => {
      const saved = existing
        ? await tx.sellerProfile.update({
            where: { id: existing.id },
            data: {
              ...profileData,
              status: "PENDING",
              rejectionReason: null,
            },
            select: { id: true, storeName: true, status: true, slug: true },
          })
        : await tx.sellerProfile.create({
            data: {
              ...profileData,
              userId: session.id,
              slug: await generateUniqueSellerSlug(input.storeName),
              status: "PENDING",
            },
            select: { id: true, storeName: true, status: true, slug: true },
          });

      // Keep the applicant's phone in sync when they don't have one on file.
      await tx.user.updateMany({
        where: { id: session.id, phone: null },
        data: { phone: input.phone },
      });

      await writeAuditLog(
        {
          actor: { id: session.id, role: session.role },
          action: AUDIT_ACTIONS.sellerApplied,
          entityType: "SellerProfile",
          entityId: saved.id,
          summary: existing
            ? `Re-applied to become a seller: ${saved.storeName}`
            : `Applied to become a seller: ${saved.storeName}`,
          metadata: {
            sellerId: saved.id,
            storeName: saved.storeName,
            region: input.region,
            city: input.city,
            isReapplication: Boolean(existing),
          },
        },
        tx,
      );

      return saved;
    });

    revalidatePath("/become-seller");
    revalidatePath("/admin/sellers");
    revalidatePath("/admin");

    return {
      ok: true,
      message: `Application submitted for "${seller.storeName}". An admin will review it shortly.`,
    };
  } catch (error) {
    return toActionError(error);
  }
}

/**
 * Store details, edited from the seller dashboard. Saving after a rejection sends
 * the store back for review; the name is fixed once a store is approved.
 */
export async function updateStoreAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireRole("SELLER", "/seller-dashboard/store");
    const store = await prisma.sellerProfile.findUnique({
      where: { userId: session.id },
      select: { id: true, status: true, storeName: true },
    });
    if (!store) return { ok: false, message: "Your store could not be found." };
    if (store.status === "SUSPENDED") {
      return { ok: false, message: "Your store is suspended. Please contact support." };
    }

    const approved = store.status === "APPROVED";
    const resubmitting = store.status === "REJECTED";
    const input = parseInput(becomeSellerSchema, {
      storeName: approved ? store.storeName : formData.get("storeName"),
      tagline: formData.get("tagline") ?? "",
      bio: formData.get("bio"),
      region: formData.get("region"),
      city: formData.get("city"),
      phone: formData.get("phone"),
      acceptSellerTerms: true, // accepted when the store was created
    });

    await prisma.$transaction(async (tx) => {
      // Matching on the status we read stops a save from undoing a decision made meanwhile.
      const saved = await tx.sellerProfile.updateMany({
        where: { id: store.id, status: store.status },
        data: {
          storeName: input.storeName,
          tagline: input.tagline || null,
          bio: input.bio,
          region: input.region,
          city: input.city,
          phone: input.phone,
          ...(resubmitting ? { status: "PENDING" as const, rejectionReason: null } : {}),
        },
      });
      if (saved.count === 0) {
        throw new DomainError("CONFLICT", "Your store was just reviewed. Refresh the page and try again.");
      }
      await writeAuditLog(
        {
          actor: { id: session.id, role: session.role },
          action: resubmitting ? AUDIT_ACTIONS.sellerApplied : AUDIT_ACTIONS.sellerUpdated,
          entityType: "SellerProfile",
          entityId: store.id,
          summary: resubmitting
            ? `Re-applied to become a seller: ${input.storeName}`
            : `Updated store details: ${input.storeName}`,
          metadata: { sellerId: store.id, storeName: input.storeName },
        },
        tx,
      );
    });

    revalidatePath("/seller-dashboard", "layout");
    revalidatePath("/admin", "layout");
    revalidatePath(`/seller/${store.id}`);
    return {
      ok: true,
      message: resubmitting ? "Store details saved and sent for review." : "Store details saved.",
    };
  } catch (error) {
    return toActionError(error);
  }
}

// ---------------------------------------------------------------------------
// Profile update (all roles)
// ---------------------------------------------------------------------------

export async function updateProfileAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await getSession();
    if (!session) return { ok: false, message: "Please log in again." };

    const input = parseInput(updateProfileSchema, {
      name: formData.get("name"),
      phone: optionalString(formData, "phone") ?? "",
      locale: optionalString(formData, "locale"),
    });

    await prisma.user.update({
      where: { id: session.id },
      data: {
        name: input.name,
        phone: input.phone ?? null,
        ...(input.locale ? { locale: input.locale } : {}),
      },
    });

    await writeAuditLog({
      actor: { id: session.id, role: session.role },
      action: AUDIT_ACTIONS.userProfileUpdated,
      entityType: "User",
      entityId: session.id,
      summary: `${session.email} updated their profile`,
      metadata: { name: input.name, hasPhone: Boolean(input.phone), locale: input.locale ?? session.locale },
    });

    revalidatePath("/profile");
    revalidatePath("/", "layout");

    return { ok: true, message: "Profile updated." };
  } catch (error) {
    return toActionError(error);
  }
}

// ---------------------------------------------------------------------------
// Change password (all roles)
// ---------------------------------------------------------------------------

export async function changePasswordAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await getSession();
    if (!session) return { ok: false, message: "Please log in again." };

    const input = parseInput(changePasswordSchema, {
      currentPassword: formData.get("currentPassword"),
      newPassword: formData.get("newPassword"),
      confirmPassword: formData.get("confirmPassword"),
    });

    const result = await changePassword(session.id, input.currentPassword, input.newPassword);
    if (result.status === "invalid") {
      const message = "Your current password is not correct.";
      return { ok: false, message, fieldErrors: { currentPassword: [message] } };
    }
    if (result.status === "locked") {
      return {
        ok: false,
        message: `Too many failed attempts. Try again in ${result.minutesLeft} minute${result.minutesLeft === 1 ? "" : "s"}.`,
      };
    }

    // The change ended every session, so give this device a new one.
    await createSession(session.id);
    return { ok: true, message: "Password changed. Any other devices have been signed out." };
  } catch (error) {
    return toActionError(error);
  }
}
