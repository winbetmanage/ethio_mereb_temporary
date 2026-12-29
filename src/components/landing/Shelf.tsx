"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { IconArrowLeft, IconArrowRight } from "@tabler/icons-react";
import { cn } from "@/lib/utils/cn";

const ARROW =
  "focus-ring inline-flex size-11 items-center justify-center rounded-full border border-ink/20 bg-white text-ink transition-colors hover:border-ink disabled:cursor-default disabled:opacity-35 disabled:hover:border-ink/20";

/** The mouse must travel this far before a press counts as a drag instead of a click. */
const DRAG_START_PX = 6;

interface Drag {
  startX: number;
  startScroll: number;
  lastX: number;
  lastTime: number;
  /** Pixels per millisecond, used to let the row glide after a quick drag. */
  speed: number;
  moved: boolean;
}

/** A sideways-scrolling row: drag, swipe, scroll, arrow keys or the two buttons. Children are <li> items. */
export function Shelf({ label, children }: { label: string; children: ReactNode }) {
  const listRef = useRef<HTMLUListElement>(null);
  const drag = useRef<Drag | null>(null);
  const settleTimer = useRef<number | undefined>(undefined);
  /** True from the end of a drag until the click it causes has been swallowed. */
  const swallowClick = useRef(false);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const start = list.scrollLeft <= 4;
    const end = list.scrollLeft + list.clientWidth >= list.scrollWidth - 4;
    setEdges((now) => (now.start === start && now.end === end ? now : { start, end }));
  }, []);

  useEffect(() => {
    measure();
    const list = listRef.current;
    if (!list) return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => {
      observer.disconnect();
      window.clearTimeout(settleTimer.current);
    };
  }, [measure]);

  // Touch screens already swipe by themselves, so only the mouse needs this.
  const startDrag = (event: PointerEvent<HTMLUListElement>) => {
    swallowClick.current = false;
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    const list = event.currentTarget;
    if (list.scrollWidth <= list.clientWidth) return;
    drag.current = {
      startX: event.clientX,
      startScroll: list.scrollLeft,
      lastX: event.clientX,
      lastTime: event.timeStamp,
      speed: 0,
      moved: false,
    };
  };

  const moveDrag = (event: PointerEvent<HTMLUListElement>) => {
    const now = drag.current;
    if (!now) return;
    const list = event.currentTarget;
    if (event.buttons === 0) {
      endDrag(event); // released outside the window
      return;
    }
    const distance = event.clientX - now.startX;
    if (!now.moved) {
      if (Math.abs(distance) < DRAG_START_PX) return;
      now.moved = true;
      window.clearTimeout(settleTimer.current);
      list.setPointerCapture(event.pointerId);
      list.style.scrollSnapType = "none";
      list.style.cursor = "grabbing";
    }
    const elapsed = event.timeStamp - now.lastTime;
    if (elapsed > 0) now.speed = (event.clientX - now.lastX) / elapsed;
    now.lastX = event.clientX;
    now.lastTime = event.timeStamp;
    list.scrollLeft = now.startScroll - distance;
  };

  const endDrag = (event: PointerEvent<HTMLUListElement>) => {
    const now = drag.current;
    drag.current = null;
    if (!now?.moved) return;
    const list = event.currentTarget;
    swallowClick.current = true;
    list.style.cursor = "";

    // Glide on a little after a quick drag, then stop with an item at the left edge.
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const resting = event.timeStamp - now.lastTime > 80;
    const farthest = list.clientWidth / 2;
    const glide = calm || resting ? 0 : Math.max(-farthest, Math.min(farthest, now.speed * 220));
    const target = list.scrollLeft - glide;
    const inset = Number.parseFloat(getComputedStyle(list).paddingLeft) || 0;
    const stops = Array.from(list.children, (item) => (item as HTMLElement).offsetLeft - inset);
    const nearest = stops.reduce((best, stop) => (Math.abs(stop - target) < Math.abs(best - target) ? stop : best), 0);
    list.scrollTo({ left: nearest, behavior: calm ? "auto" : "smooth" });
    settleTimer.current = window.setTimeout(() => {
      list.style.scrollSnapType = "";
    }, 600);
  };

  /** Letting go of a drag on top of a product must not open it. */
  const stopDragClick = (event: MouseEvent<HTMLUListElement>) => {
    if (!swallowClick.current) return;
    swallowClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const move = (direction: 1 | -1) => {
    const list = listRef.current;
    if (!list) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.scrollBy({ left: direction * list.clientWidth * 0.75, behavior: calm ? "auto" : "smooth" });
  };

  return (
    <div>
      <ul
        ref={listRef}
        onScroll={measure}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={stopDragClick}
        onDragStart={(event) => event.preventDefault()}
        tabIndex={0}
        aria-label={label}
        className={cn(
          "scrollbar-none relative -mx-4 flex select-none snap-x snap-proximity scroll-px-4 gap-5 overflow-x-auto px-4 pb-6 pt-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 sm:-mx-6 sm:scroll-px-6 sm:gap-7 sm:px-6",
          edges.start && edges.end ? null : "cursor-grab",
        )}
      >
        {children}
      </ul>
      {edges.start && edges.end ? null : (
        <div className="mt-2 flex gap-2">
          <button type="button" className={ARROW} onClick={() => move(-1)} disabled={edges.start} aria-label="Scroll back">
            <IconArrowLeft className="size-5" aria-hidden="true" />
          </button>
          <button type="button" className={ARROW} onClick={() => move(1)} disabled={edges.end} aria-label="Scroll forward">
            <IconArrowRight className="size-5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
