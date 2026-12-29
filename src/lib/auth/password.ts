import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { compare } from "bcryptjs";

/**
 * Password hashing with scrypt (memory-hard, built into Node).
 *
 * Stored format: scrypt$N$r$p$salt$hash (salt and hash are base64url). The cost
 * travels with each hash, so it can be raised later without breaking old ones.
 * Hashes made by the earlier bcrypt version still verify and are replaced on
 * the next successful login (see needsRehash).
 */
const COST = { N: 2 ** 15, r: 8, p: 3 } as const;
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;
const MAX_MEMORY = 128 * 1024 * 1024;

function derive(plain: string, salt: Buffer, length: number, cost: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // NFKC makes the same password match whichever keyboard typed it.
    scrypt(plain.normalize("NFKC"), salt, length, { ...cost, maxmem: MAX_MEMORY }, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

/** Hash a plaintext password for storage in User.passwordHash. */
export async function hashPassword(plain: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const key = await derive(plain, salt, KEY_LENGTH, COST);
  return ["scrypt", COST.N, COST.r, COST.p, salt.toString("base64url"), key.toString("base64url")].join("$");
}

/** Check a plaintext password against a stored scrypt (or older bcrypt) hash. */
export async function verifyPassword(plain: string, passwordHash: string): Promise<boolean> {
  if (!plain || !passwordHash) return false;
  try {
    if (!passwordHash.startsWith("scrypt$")) return await compare(plain, passwordHash);

    const [, n, r, p, salt, hash] = passwordHash.split("$");
    if (!n || !r || !p || !salt || !hash) return false;
    const expected = Buffer.from(hash, "base64url");
    if (expected.length !== KEY_LENGTH) return false;
    const actual = await derive(plain, Buffer.from(salt, "base64url"), KEY_LENGTH, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
    });
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/** True when a stored hash was not made with the current algorithm and cost. */
export function needsRehash(passwordHash: string): boolean {
  return !passwordHash.startsWith(`scrypt$${COST.N}$${COST.r}$${COST.p}$`);
}

let decoyHash: Promise<string> | undefined;

/** Spend the same time as a real check, so response time does not reveal which emails exist. */
export async function verifyAgainstDecoy(plain: string): Promise<void> {
  decoyHash ??= hashPassword(randomBytes(24).toString("hex"));
  await verifyPassword(plain, await decoyHash);
}
