"use client";

import { useCallback, useEffect, useRef } from "react";
import { StageView } from "@/components/stage/StageView";
import type { View } from "@/components/stage/stage";
import { PLAN_PARTS, planPartAt } from "@/components/stage/plan-parts";
import type { PlanView } from "@/components/stage/plan-view";

type Props = {
  checks: readonly { part: string; found: string }[];
  pass: string;
  unproven: string;
  asks: string;
  caption: string;
};

/** The part of the drawing the platform cannot prove from the sheet: its rooms carry no label. */
const UNPROVEN = PLAN_PARTS - 1;

/**
 * The flagship's drawing and its readout. As the visitor scrolls past, the
 * drawing is checked part by part, and the line for each part fills in as its
 * check finishes: what was measured and the verdict. The last part cannot be
 * proven from the sheet, so it stays grey and its line says a person decides.
 * Only scrolling moves it. Without WebGL the readout works alone.
 */
export function SheetCheck({ checks, pass, unproven, asks, caption }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const view = useRef<PlanView | null>(null);

  const measure = useCallback(() => {
    const el = box.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    // From the drawing's top coming well into the screen to it nearing the top: the check is watched, not found finished.
    const progress = Math.min(1, Math.max(0, (vh * 0.82 - r.top) / (vh * 0.6)));
    view.current?.setProgress(progress);
    el.querySelectorAll<HTMLElement>("[data-check]").forEach((row, g) => {
      row.toggleAttribute("data-done", planPartAt(progress, g) >= 0.6);
    });
  }, []);

  const load = useCallback(() => import("@/components/stage/plan-view").then((m) => m.planView({ unproven: UNPROVEN })), []);
  const onView = useCallback(
    (v: View | null) => {
      view.current = v as PlanView | null;
      measure();
    },
    [measure],
  );

  useEffect(() => {
    let raf = 0;
    const on = () => {
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          measure();
        });
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [measure]);

  return (
    <div ref={box} className="sheet-check">
      <StageView className="sheet-check__stage" load={load} onView={onView} />
      <ol className="sheet-check__log">
        {checks.map((check, g) => (
          <li key={check.part} data-check data-unproven={g === UNPROVEN ? "" : undefined}>
            <span className="sheet-check__n">{String(g + 1).padStart(2, "0")}</span>
            <span className="sheet-check__part">{check.part}</span>
            <span className="sheet-check__found">
              <bdi>{check.found}</bdi>
            </span>
            <span className="sheet-check__verdict">{g === UNPROVEN ? `${unproven} · ${asks}` : pass}</span>
          </li>
        ))}
      </ol>
      <p className="sheet-check__caption">{caption}</p>
    </div>
  );
}
