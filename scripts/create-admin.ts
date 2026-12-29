/**
 * Create an ADMIN account. The password is read from standard input, so it is
 * never stored in a file or shown in the process list.
 *
 *   npm run admin:create -- someone@example.com "Full Name"
 */
import { createInterface } from "node:readline";
import { hashPassword } from "../src/lib/auth/password";
import { prisma } from "../src/lib/db/prisma";
import { emailSchema, passwordSchema } from "../src/lib/validators/auth.schema";
import { writeAuditLog } from "../src/server/services/audit.service";

async function readPassword(): Promise<string> {
  process.stdout.write("Password (visible while typing): ");
  const lines = createInterface({ input: process.stdin });
  for await (const line of lines) {
    lines.close();
    return line;
  }
  return "";
}

async function main(): Promise<void> {
  const email = emailSchema.parse(process.argv[2] ?? "");
  const name = process.argv[3]?.trim() || "Ethiomereb Admin";
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) {
    throw new Error(`An account with ${email} already exists. Nothing was changed.`);
  }
  const password = passwordSchema.parse(await readPassword());
  const user = await prisma.user.create({
    data: { email, name, role: "ADMIN", status: "ACTIVE", passwordHash: await hashPassword(password) },
    select: { id: true },
  });
  await writeAuditLog({
    action: "user.admin_created",
    entityType: "User",
    entityId: user.id,
    summary: `Admin account created from the command line: ${email}`,
    metadata: { email },
  });
  console.log(`\nAdmin account created: ${email}`);
}

main()
  .catch((error) => {
    console.error("\nCould not create the admin:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
