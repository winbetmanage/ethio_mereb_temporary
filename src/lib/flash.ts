import "server-only";
import { cookies } from "next/headers";
import { FLASH_COOKIE } from "@/config/flash";

/** Show `message` as a success toast after the redirect that follows. */
export async function setFlash(message: string): Promise<void> {
  const store = await cookies();
  // Readable by the browser on purpose: FlashToast shows it once, then clears it.
  store.set(FLASH_COOKIE, message, { path: "/", maxAge: 30, sameSite: "lax", httpOnly: false });
}
