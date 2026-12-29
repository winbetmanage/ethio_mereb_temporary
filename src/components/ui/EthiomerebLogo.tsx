import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils/cn";

export interface EthiomerebLogoProps {
  size?: "sm" | "md" | "lg";
  withWordmark?: boolean;
  /** "light" renders light text for dark backgrounds (footer). */
  tone?: "dark" | "light";
  href?: string | null;
  className?: string;
}

/** Mark height in px (the woven bag is taller than it is wide). */
const MARK_SIZES = { sm: 34, md: 44, lg: 60 } as const;
const WORD_SIZES = { sm: "text-base", md: "text-lg", lg: "text-2xl" } as const;

/**
 * Ethiomereb brand lockup: the woven shopping bag and the wordmark.
 * logo-mark.png is a trimmed, resized copy of public/images/logo.png.
 */
export function EthiomerebLogo({
  size = "md",
  withWordmark = true,
  tone = "dark",
  href = "/",
  className,
}: EthiomerebLogoProps) {
  const markHeight = MARK_SIZES[size];

  const content = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <Image
        src="/images/logo-mark.png"
        alt={withWordmark ? "" : "Ethiomereb"}
        width={Math.round((markHeight * 143) / 176)}
        height={markHeight}
        priority
        className="shrink-0"
      />
      {withWordmark ? (
        <span className={cn("font-display font-extrabold leading-none tracking-tight", WORD_SIZES[size])}>
          <span className={tone === "light" ? "text-white" : "text-ink"}>Ethio</span>
          <span className={tone === "light" ? "text-brand-light" : "text-brand-dark"}>mereb</span>
        </span>
      ) : null}
    </span>
  );

  if (!href) return content;

  return (
    <Link href={href} aria-label="Ethiomereb home" className="focus-ring inline-flex rounded-xl">
      {content}
    </Link>
  );
}

export default EthiomerebLogo;
