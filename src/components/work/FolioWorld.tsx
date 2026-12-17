"use client";

import { useCallback, useEffect, useRef } from "react";
import { StageView } from "@/components/stage/StageView";
import type { View } from "@/components/stage/stage";
import type { FolioMarks, FolioView } from "@/components/stage/folio-view";

/**
 * The work page's flat file, beside the page's index. Pointing at a line of
 * the index, or at a drawer of the chest, slides that project's drawer out
 * and marks its line; a click on a drawer goes down the page to the project.
 * Nothing moves until the visitor points at something.
 */
export function FolioWorld({ rtl, count }: { rtl: boolean; count: number }) {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<FolioView | null>(null);
  const marks = useRef<FolioMarks | null>(null);

  const load = useCallback(() => import("@/components/stage/folio-view").then((m) => m.folioView({ count, rtl })), [count, rtl]);
  const onView = useCallback((next: View | null) => {
    const folio = next as FolioView | null;
    view.current = folio;
    marks.current = null;
    folio?.onMarks((now) => {
      marks.current = now;
    });
  }, []);

  useEffect(() => {
    const world = root.current;
    const page = world?.closest("article");
    if (!world || !page) return;
    const lines = [...page.querySelectorAll<HTMLAnchorElement>("[data-folio-item]")];
    let shown: number | null = null;

    const show = (index: number | null) => {
      if (index === shown) return;
      shown = index;
      view.current?.setOpen(index);
      lines.forEach((line, i) => line.toggleAttribute("data-on", i === index));
      world.toggleAttribute("data-over", index !== null);
    };
    /** The drawer under a point of the screen, or null. */
    const drawerAt = (event: PointerEvent | MouseEvent): number | null => {
      const drawers = marks.current?.drawers;
      if (!drawers) return null;
      const box = world.getBoundingClientRect();
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      let found: number | null = null;
      let nearest = Infinity;
      drawers.forEach((drawer, i) => {
        if (x < drawer.left - 12 || x > drawer.right + 12 || y < drawer.top || y > drawer.bottom) return;
        const off = Math.abs(y - (drawer.top + drawer.bottom) / 2);
        if (off < nearest) {
          nearest = off;
          found = i;
        }
      });
      return found;
    };

    const stops: (() => void)[] = [];
    const on = <T extends EventTarget>(target: T, name: string, fn: (event: never) => void) => {
      target.addEventListener(name, fn as EventListener);
      stops.push(() => target.removeEventListener(name, fn as EventListener));
    };
    lines.forEach((line, i) => {
      on(line, "pointerenter", () => show(i));
      on(line, "focus", () => show(i));
      on(line, "pointerleave", () => show(null));
      on(line, "blur", () => show(null));
    });
    on(world, "pointermove", (event: PointerEvent) => {
      // A finger has no hover: its tap is the click below.
      if (event.pointerType === "mouse") show(drawerAt(event));
    });
    on(world, "pointerleave", () => show(null));
    on(world, "click", (event: MouseEvent) => {
      const index = drawerAt(event);
      const target = index === null ? null : document.getElementById(lines[index]?.hash.slice(1) ?? "");
      if (!target) return;
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
      history.replaceState(null, "", lines[index!].hash);
    });
    return () => stops.forEach((stop) => stop());
  }, []);

  return (
    <div ref={root} className="folio-world" aria-hidden>
      <StageView className="folio-world__stage" load={load} onView={onView} poster={<FolioPoster count={count} rtl={rtl} />} />
    </div>
  );
}

/** The chest drawn flat from the front: shown until the scene runs, and where it cannot. */
function FolioPoster({ count, rtl }: { count: number; rtl: boolean }) {
  const slot = 22;
  const high = count * slot + 12;
  const way = rtl ? -1 : 1;
  return (
    <svg viewBox={`-150 -8 300 ${high + 30}`} className="folio-world__poster" fill="none" stroke="currentColor" strokeWidth="1">
      <rect x="-140" y="0" width="280" height={high} rx="4" strokeOpacity="0.9" strokeWidth="1.4" />
      <path d={`M-126 ${high}v12h252v-12`} strokeOpacity="0.4" />
      {Array.from({ length: count }, (_, i) => {
        const y = 6 + i * slot;
        return (
          <g key={i}>
            <rect x="-132" y={y + 1.5} width="264" height={slot - 3} rx="1.5" strokeOpacity="0.55" />
            <line x1={way * 22} y1={y + slot / 2} x2={way * 78} y2={y + slot / 2} strokeOpacity="0.9" strokeWidth="2.2" />
            <rect x={way > 0 ? -118 : 74} y={y + 6.5} width="44" height={slot - 13} strokeOpacity="0.4" />
          </g>
        );
      })}
    </svg>
  );
}
