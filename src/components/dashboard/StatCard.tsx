import Link from "next/link";
import type { TablerIcon } from "@tabler/icons-react";
import { cn } from "@/lib/utils/cn";

const TONES = {
  forest: "bg-forest text-white",
  sun: "bg-sun text-forest",
  green: "bg-brand-dark text-white",
  soft: "bg-brand-light text-forest",
} as const;

export interface StatCardProps {
  label: string;
  value: string;
  hint: string;
  icon: TablerIcon;
  tone: keyof typeof TONES;
  href?: string;
}

/** One headline number on a solid brand colour. */
export function StatCard({ label, value, hint, icon: Icon, tone, href }: StatCardProps) {
  const className = cn("block rounded-2xl p-5", TONES[tone]);
  const content = (
    <>
      <span className="flex items-center justify-between gap-3">
        <span className="text-[15px] font-semibold">{label}</span>
        <Icon className="size-6 shrink-0" stroke={1.75} aria-hidden="true" />
      </span>
      <span className="mt-4 block break-words text-2xl font-extrabold tabular-nums tracking-tight">{value}</span>
      <span className="mt-1 block text-sm leading-5">{hint}</span>
    </>
  );
  return href ? (
    <Link href={href} className={cn(className, "focus-ring transition-opacity hover:opacity-90")}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}
