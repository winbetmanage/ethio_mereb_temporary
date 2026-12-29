"use client";

import { useLinkStatus } from "next/link";
import { IconLoader2 } from "@tabler/icons-react";

/** Shown on a book from the click until its page opens. Must be inside the <Link>. */
export function OpeningMark() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span className="absolute inset-0 flex items-center justify-center bg-forest/60 text-white" role="status">
      <IconLoader2 className="size-9 animate-spin" aria-hidden="true" />
      <span className="sr-only">Opening</span>
    </span>
  );
}
