import { IconBook, IconFileText, IconFileTypePdf, type TablerIcon } from "@tabler/icons-react";
import { cn } from "@/lib/utils/cn";
import { HANDLES, RIBBONS, RIBBON_COLORS as C } from "./ribbons";

interface BagCard {
  label: string;
  icon: TablerIcon;
  fill: string;
  ink: string;
  x: number;
  y: number;
  rotate: number;
}

/** Kinds of product the marketplace carries — not listings. */
const CARDS: BagCard[] = [
  { label: "Books", icon: IconBook, fill: C.yellow, ink: "#043827", x: 92, y: 40, rotate: -9 },
  { label: "Texts", icon: IconFileText, fill: "#d1fae5", ink: "#047857", x: 334, y: 62, rotate: 8 },
  { label: "PDFs", icon: IconFileTypePdf, fill: C.red, ink: "#ffffff", x: 222, y: 58, rotate: -1 },
];

/** Hero artwork: digital products dropping into the logo's woven bag. */
export function WovenBag({ className }: { className?: string }) {
  return (
    <svg
      viewBox="56 0 416 488"
      className={cn("overflow-visible", className)}
      role="img"
      aria-label="Books, PDFs and texts resting in a bag woven from green, yellow and red ribbons"
    >
      <g fill="none" stroke={C.gold} strokeLinecap="round">
        <path d={HANDLES.back} strokeWidth="4" />
        <path d={HANDLES.rimBack} strokeWidth="4" />
      </g>

      <g className="animate-weave-right motion-reduce:animate-none">
        <path d={RIBBONS.greenBack} fill={C.greenSoft} />
        <path d={RIBBONS.yellowBack} fill={C.yellowSoft} />
        <path d={RIBBONS.redBack} fill={C.redSoft} />
      </g>

      {CARDS.map((card, index) => (
        <g
          key={card.label}
          className="animate-drop-in motion-reduce:animate-none"
          style={{ animationDelay: `${120 + index * 120}ms` }}
        >
          <g className="transition-transform duration-300 ease-out hover:-translate-y-4 motion-reduce:transform-none">
          <g transform={`translate(${card.x} ${card.y}) rotate(${card.rotate} 56 100)`}>
            <rect width="112" height="206" rx="12" fill="#ffffff" />
            <path d="M0 12A12 12 0 0 1 12 0H100A12 12 0 0 1 112 12V112H0Z" fill={card.fill} />
            <text x="56" y="31" textAnchor="middle" fontSize="19" fontWeight="700" fill={card.ink}>
              {card.label}
            </text>
            <card.icon x="37" y="44" width="38" height="38" color={card.ink} stroke={1.75} />
            <rect x="16" y="130" width="80" height="6" rx="3" fill="#e2e8f0" />
            <rect x="16" y="146" width="80" height="6" rx="3" fill="#e2e8f0" />
            <rect x="16" y="162" width="52" height="6" rx="3" fill="#e2e8f0" />
          </g>
          </g>
        </g>
      ))}

      <g className="animate-weave-left motion-reduce:animate-none">
        <path d={RIBBONS.greenFront} fill={C.green} />
        <path d={RIBBONS.yellowFront} fill={C.yellow} />
        <path d={RIBBONS.redFront} fill={C.red} />
      </g>

      <g fill="none" stroke={C.gold} strokeLinecap="round">
        <path d={HANDLES.rimFront} strokeWidth="6" />
        <path d={HANDLES.front} strokeWidth="6" />
      </g>
    </svg>
  );
}
