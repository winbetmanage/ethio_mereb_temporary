/**
 * Ethiomereb database seed (idempotent).
 *
 * Run with: npm run db:seed
 *
 * Creates / refreshes:
 *  - the primary catalog categories (src/config/categories.ts)
 *  - an initial ADMIN account from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD / SEED_ADMIN_NAME
 *  - public PlatformConfig rows for manual payment instructions and support contacts
 *
 * Safe to run repeatedly: categories and config keys are upserted, the admin
 * password is only hashed on first creation (existing passwords are not reset).
 */
import { PrismaClient, type Prisma } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { PRIMARY_CATEGORIES } from "../src/config/categories";
import { PLATFORM_CONFIG_KEYS } from "../src/config/marketplace";

const prisma = new PrismaClient();

const DEFAULT_ADMIN_EMAIL = "admin@ethiomereb.et";
const DEFAULT_ADMIN_PASSWORD = "ChangeMe!2026";
const DEFAULT_ADMIN_NAME = "Ethiomereb Admin";

interface ConfigSeed {
  key: string;
  value: string;
  description: string;
}

const DEFAULT_CONFIG: ConfigSeed[] = [
  {
    key: PLATFORM_CONFIG_KEYS.supportEmail,
    value: "support@ethiomereb.et",
    description: "Public support email displayed on the storefront and policy pages.",
  },
  {
    key: PLATFORM_CONFIG_KEYS.supportPhone,
    value: "+251 900 000 000",
    description: "Public support phone number displayed on the storefront and policy pages.",
  },
];

async function seedAdmin(): Promise<void> {
  const email = (process.env.SEED_ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;
  const name = (process.env.SEED_ADMIN_NAME || DEFAULT_ADMIN_NAME).trim();

  if (password.length < 8) {
    throw new Error("SEED_ADMIN_PASSWORD must be at least 8 characters long.");
  }
  if (password === DEFAULT_ADMIN_PASSWORD) {
    console.warn(
      "[seed] WARNING: using the default admin password. Set SEED_ADMIN_PASSWORD before deploying.",
    );
  }

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true, role: true },
  });

  if (existing) {
    // Never reset an existing admin's password; just make sure the account is an active admin.
    await prisma.user.update({
      where: { id: existing.id },
      data: { name, role: "ADMIN", status: "ACTIVE" },
    });
    console.log(`[seed] Admin account ready: ${email}`);
    return;
  }

  const passwordHash = await hashPassword(password);
  await prisma.user.create({
    data: {
      email,
      name,
      passwordHash,
      role: "ADMIN",
      status: "ACTIVE",
    },
  });
  console.log(`[seed] Admin account created: ${email}`);
}

async function seedCategories(): Promise<void> {
  for (const category of PRIMARY_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      create: {
        slug: category.slug,
        name: category.name,
        description: category.description,
        icon: category.icon,
        sortOrder: category.sortOrder,
        isActive: true,
      },
      update: {
        name: category.name,
        description: category.description,
        icon: category.icon,
        sortOrder: category.sortOrder,
        isActive: true,
      },
    });
  }
  // Hide (never delete) categories that are no longer in the config.
  const retired = await prisma.category.updateMany({
    where: { slug: { notIn: PRIMARY_CATEGORIES.map((category) => category.slug) }, isActive: true },
    data: { isActive: false },
  });
  if (retired.count > 0) console.log(`[seed] Categories hidden: ${retired.count}`);
  console.log(`[seed] Categories ready: ${PRIMARY_CATEGORIES.length}`);
}

async function seedPlatformConfig(): Promise<void> {
  for (const config of DEFAULT_CONFIG) {
    await prisma.platformConfig.upsert({
      where: { key: config.key },
      create: {
        key: config.key,
        value: config.value as Prisma.InputJsonValue,
        description: config.description,
        isPublic: true,
      },
      update: {
        description: config.description,
        isPublic: true,
      },
    });
  }
  console.log(`[seed] Platform config ready: ${DEFAULT_CONFIG.length} keys`);
}

async function main(): Promise<void> {
  console.log("[seed] Starting Ethiomereb seed…");
  await seedAdmin();
  await seedCategories();
  await seedPlatformConfig();
  console.log("[seed] Done.");
}

main()
  .catch((error) => {
    console.error("[seed] Failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
