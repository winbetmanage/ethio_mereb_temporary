import { RIBBONS, RIBBON_COLORS as C } from "./ribbons";

/** Large static crop of the logo's crossing ribbons, used as decoration. */
export function RibbonSweep({ className }: { className?: string }) {
  return (
    <svg viewBox="70 150 390 335" className={className} aria-hidden="true">
      <path d={RIBBONS.greenBack} fill={C.greenSoft} />
      <path d={RIBBONS.yellowBack} fill={C.yellowSoft} />
      <path d={RIBBONS.redBack} fill={C.redSoft} />
      <path d={RIBBONS.greenFront} fill={C.green} />
      <path d={RIBBONS.yellowFront} fill={C.yellow} />
      <path d={RIBBONS.redFront} fill={C.red} />
    </svg>
  );
}
