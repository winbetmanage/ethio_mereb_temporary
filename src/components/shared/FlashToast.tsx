"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { toast } from "@/components/shadcn/sonner";
import { FLASH_COOKIE } from "@/config/flash";

function showFlash() {
  const prefix = `${FLASH_COOKIE}=`;
  const entry = document.cookie.split("; ").find((part) => part.startsWith(prefix));
  if (!entry) return;
  document.cookie = `${FLASH_COOKIE}=; path=/; max-age=0`;
  try {
    const message = decodeURIComponent(entry.slice(prefix.length));
    if (message) toast.success(message);
  } catch {
    // Not a message we wrote.
  }
}

/** Shows the message a Server Action left behind before redirecting. */
export function FlashToast() {
  const pathname = usePathname();

  useEffect(showFlash, [pathname]);

  // Covers redirects back to the same page, where the pathname does not change.
  useEffect(() => {
    const store = (window as unknown as { cookieStore?: EventTarget }).cookieStore;
    store?.addEventListener("change", showFlash);
    return () => store?.removeEventListener("change", showFlash);
  }, []);

  return null;
}
