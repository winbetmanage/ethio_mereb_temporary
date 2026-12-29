import { useId } from "react";
import { cn } from "@/lib/utils/cn";
import { RIBBON_COLORS as C } from "./ribbons";

/** A strip of tibeb, the woven border on Ethiopian cloth, in the logo's three colours. */
export function Tibeb({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg className={cn("block h-7 w-full", className)} aria-hidden="true">
      <defs>
        <pattern id={id} width="56" height="28" patternUnits="userSpaceOnUse">
          <rect width="56" height="28" fill="#043827" />
          <path d="M0 3H56M0 25H56" stroke={C.yellow} strokeWidth="2" />
          <path d="M14 6L22 14L14 22L6 14Z" fill={C.red} />
          <path d="M14 10L18 14L14 18L10 14Z" fill={C.yellow} />
          <path d="M42 6L50 14L42 22L34 14Z" fill={C.green} />
          <path d="M42 10L46 14L42 18L38 14Z" fill="#ffffff" />
          <path d="M28 9V19M23 14H33M0 9V19M-5 14H5M56 9V19M51 14H61" stroke={C.yellow} strokeWidth="2" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
